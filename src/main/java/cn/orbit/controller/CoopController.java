package cn.orbit.controller;

import com.google.zxing.BarcodeFormat;
import com.google.zxing.WriterException;
import com.google.zxing.qrcode.QRCodeWriter;
import jakarta.servlet.http.HttpServletRequest;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.net.*;
import java.util.*;
import javax.imageio.ImageIO;
import org.springframework.http.*;
import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.*;

@Controller
public class CoopController {
    @GetMapping("/nav")
    public String navigator() { return "navigator"; }

    @GetMapping("/api/coop/addresses")
    @ResponseBody
    public RunController.Reply addresses() throws SocketException {
        return RunController.Reply.success(options());
    }

    private List<String> options() throws SocketException {
        List<String> primary = new ArrayList<>(), other = new ArrayList<>();
        for (var nic : Collections.list(NetworkInterface.getNetworkInterfaces())) {
            if (!nic.isUp() || nic.isLoopback()) continue;
            String label = (nic.getDisplayName() + " " + nic.getName()).toLowerCase(Locale.ROOT);
            boolean virtual = label.matches(".*(vmware|virtual|hyper-v|wsl|docker|vpn|tun[0-9]).*");
            for (var ip : Collections.list(nic.getInetAddresses())) {
                if (ip instanceof Inet4Address && ip.isSiteLocalAddress()) {
                    if (virtual) other.add(ip.getHostAddress());
                    else if (label.matches(".*(wireless|wi-fi|wlan|无线).*")) primary.add(0, ip.getHostAddress());
                    else primary.add(ip.getHostAddress());
                }
            }
        }
        primary.addAll(other);
        primary.add("127.0.0.1");
        return primary;
    }

    @GetMapping(value="/api/coop/qr", produces=MediaType.IMAGE_PNG_VALUE)
    @ResponseBody
    public ResponseEntity<byte[]> qr(@RequestParam String address, @RequestParam String code,
                                    HttpServletRequest request) throws IOException, WriterException {
        if (!code.matches("[0-9]{6}") || !options().contains(address)) {
            return ResponseEntity.badRequest().build();
        }
        String url = "http://" + address + ":" + request.getLocalPort() + "/nav#" + code;
        var matrix = new QRCodeWriter().encode(url, BarcodeFormat.QR_CODE, 300, 300);
        var image = new BufferedImage(300, 300, BufferedImage.TYPE_BYTE_BINARY);
        for (int y = 0; y < 300; y++) {
            for (int x = 0; x < 300; x++) image.setRGB(x, y, matrix.get(x,y) ? 0 : 0xffffff);
        }
        var bytes = new ByteArrayOutputStream();
        ImageIO.write(image, "png", bytes);
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(bytes.toByteArray());
    }
}
