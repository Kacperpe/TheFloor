package pl.kacperpe.podloga;

import java.io.BufferedInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.DatagramPacket;
import java.net.DatagramSocket;
import java.net.Inet4Address;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.InterfaceAddress;
import java.net.NetworkInterface;
import java.net.ServerSocket;
import java.net.Socket;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Collections;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;
import java.util.concurrent.BlockingQueue;
import java.util.concurrent.LinkedBlockingQueue;
import java.util.concurrent.TimeUnit;

/**
 * Połączenie dwóch telefonów w jednej sieci Wi-Fi (albo przez hotspot jednego z nich).
 * Bez zależności od Androida, żeby dało się to testować na zwykłej Javie.
 * Wiadomości to pojedyncze linie UTF-8. Pusta linia to sygnał „żyję”.
 */
public class Siec {
    public interface Odbiorca {
        /** typ: czekam, polaczono, znaleziono (ip|nazwa), msg, rozlaczono, blad */
        void zdarzenie(String typ, String dane);
    }

    public static final int PORT = 47821;
    private static final String PYTANIE = "PODLOGA?";
    private static final String ODPOWIEDZ = "PODLOGA!";
    private static final int MAKS_LINIA = 6_000_000;

    private final Odbiorca odbiorca;
    private int sesja;
    private ServerSocket serwer;
    private DatagramSocket udp;
    private Socket gniazdo;
    private BlockingQueue<String> doWyslania;

    public Siec(Odbiorca o) {
        odbiorca = o;
    }

    private synchronized boolean aktualna(int s) {
        return s == sesja;
    }

    private void zglos(int s, String typ, String dane) {
        if (aktualna(s)) odbiorca.zdarzenie(typ, dane);
    }

    private static void watek(Runnable r) {
        Thread t = new Thread(r, "podloga-siec");
        t.setDaemon(true);
        t.start();
    }

    private static void zamknijCicho(AutoCloseable c) {
        if (c == null) return;
        try {
            c.close();
        } catch (Exception ignored) {
        }
    }

    /** Zakłada grę: czeka na jedną osobę i odpowiada na szukanie w sieci. */
    public synchronized void zaloz(String nazwa) {
        zamknij();
        final int s = sesja;
        try {
            serwer = new ServerSocket();
            serwer.setReuseAddress(true);
            serwer.bind(new InetSocketAddress(PORT));
        } catch (IOException e) {
            zamknijCicho(serwer);
            odbiorca.zdarzenie("blad", "Nie udało się założyć gry. Zamknij i otwórz aplikację.");
            return;
        }
        final ServerSocket ss = serwer;
        watek(() -> {
            try {
                Socket g = ss.accept();
                polacz(s, g);
            } catch (IOException e) {
                zglos(s, "blad", "Przerwano czekanie na drugi telefon.");
            }
        });
        try {
            udp = new DatagramSocket(null);
            udp.setReuseAddress(true);
            udp.bind(new InetSocketAddress(PORT));
            final DatagramSocket u = udp;
            final byte[] odp = (ODPOWIEDZ + nazwa).getBytes(StandardCharsets.UTF_8);
            watek(() -> {
                byte[] b = new byte[256];
                while (!u.isClosed()) {
                    try {
                        DatagramPacket p = new DatagramPacket(b, b.length);
                        u.receive(p);
                        String t = new String(p.getData(), 0, p.getLength(), StandardCharsets.UTF_8);
                        if (t.equals(PYTANIE)) u.send(new DatagramPacket(odp, odp.length, p.getSocketAddress()));
                    } catch (IOException e) {
                        if (u.isClosed()) return;
                    }
                }
            });
        } catch (IOException e) {
            udp = null; // zostaje łączenie po adresie
        }
        odbiorca.zdarzenie("czekam", String.join(", ", adresy()));
    }

    /** Szuka założonych gier w sieci, aż do połączenia albo zamknięcia. */
    public synchronized void szukaj() {
        zamknij();
        final int s = sesja;
        try {
            udp = new DatagramSocket();
            udp.setBroadcast(true);
        } catch (IOException e) {
            odbiorca.zdarzenie("blad", "Nie mogę szukać w sieci. Wpisz adres ręcznie.");
            return;
        }
        final DatagramSocket u = udp;
        watek(() -> {
            byte[] q = PYTANIE.getBytes(StandardCharsets.UTF_8);
            while (!u.isClosed()) {
                for (InetAddress a : rozgloszenia()) {
                    try {
                        u.send(new DatagramPacket(q, q.length, a, PORT));
                    } catch (IOException ignored) {
                    }
                }
                try {
                    Thread.sleep(1000);
                } catch (InterruptedException e) {
                    return;
                }
            }
        });
        watek(() -> {
            byte[] b = new byte[512];
            while (!u.isClosed()) {
                try {
                    DatagramPacket p = new DatagramPacket(b, b.length);
                    u.receive(p);
                    String t = new String(p.getData(), 0, p.getLength(), StandardCharsets.UTF_8);
                    if (t.startsWith(ODPOWIEDZ))
                        zglos(s, "znaleziono", p.getAddress().getHostAddress() + "|" + t.substring(ODPOWIEDZ.length()));
                } catch (IOException e) {
                    if (u.isClosed()) return;
                }
            }
        });
    }

    public synchronized void dolacz(String adres) {
        zamknij();
        final int s = sesja;
        watek(() -> {
            Socket g = new Socket();
            try {
                g.connect(new InetSocketAddress(adres.trim(), PORT), 5000);
                polacz(s, g);
            } catch (Exception e) {
                zamknijCicho(g);
                zglos(s, "blad", "Nie udało się połączyć. Sprawdź, czy oba telefony są w tej samej sieci.");
            }
        });
    }

    private void polacz(int s, Socket g) throws IOException {
        final BlockingQueue<String> kolejka = new LinkedBlockingQueue<>();
        synchronized (this) {
            if (s != sesja) {
                zamknijCicho(g);
                return;
            }
            g.setTcpNoDelay(true);
            g.setSoTimeout(9000);
            gniazdo = g;
            doWyslania = kolejka;
            zamknijCicho(serwer);
            zamknijCicho(udp);
            serwer = null;
            udp = null;
        }
        final OutputStream out = g.getOutputStream();
        final InputStream in = new BufferedInputStream(g.getInputStream(), 1 << 16);
        watek(() -> {
            try {
                while (!g.isClosed()) {
                    String m = kolejka.poll(2, TimeUnit.SECONDS);
                    out.write(((m == null ? "" : m) + "\n").getBytes(StandardCharsets.UTF_8));
                    out.flush();
                }
            } catch (Exception e) {
                zamknijCicho(g);
            }
        });
        zglos(s, "polaczono", "");
        try {
            String l;
            while ((l = linia(in)) != null) if (!l.isEmpty()) zglos(s, "msg", l);
        } catch (IOException ignored) {
        }
        zamknijCicho(g);
        zglos(s, "rozlaczono", "");
    }

    private static String linia(InputStream in) throws IOException {
        ByteArrayOutputStream b = new ByteArrayOutputStream();
        int c;
        while ((c = in.read()) != '\n') {
            if (c < 0) return null;
            if (b.size() >= MAKS_LINIA) throw new IOException("za długa wiadomość");
            b.write(c);
        }
        return new String(b.toByteArray(), StandardCharsets.UTF_8);
    }

    public synchronized void wyslij(String m) {
        if (doWyslania != null) doWyslania.add(m.replace('\n', ' '));
    }

    public synchronized void zamknij() {
        sesja++;
        zamknijCicho(serwer);
        zamknijCicho(udp);
        zamknijCicho(gniazdo);
        serwer = null;
        udp = null;
        gniazdo = null;
        doWyslania = null;
    }

    private static List<InterfaceAddress> karty() {
        List<InterfaceAddress> w = new ArrayList<>();
        try {
            for (NetworkInterface n : Collections.list(NetworkInterface.getNetworkInterfaces())) {
                if (!n.isUp() || n.isLoopback()) continue;
                for (InterfaceAddress a : n.getInterfaceAddresses())
                    if (a.getAddress() instanceof Inet4Address && a.getBroadcast() != null) w.add(a);
            }
        } catch (IOException ignored) {
        }
        return w;
    }

    public static List<String> adresy() {
        List<String> w = new ArrayList<>();
        for (InterfaceAddress a : karty()) w.add(a.getAddress().getHostAddress());
        return w;
    }

    private static Set<InetAddress> rozgloszenia() {
        Set<InetAddress> w = new LinkedHashSet<>();
        for (InterfaceAddress a : karty()) w.add(a.getBroadcast());
        try {
            w.add(InetAddress.getByName("255.255.255.255"));
        } catch (IOException ignored) {
        }
        return w;
    }
}
