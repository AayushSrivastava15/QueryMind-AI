package com.querymind.connection;

import com.querymind.common.config.AppProperties;
import java.net.Inet6Address;
import java.net.InetAddress;
import java.net.UnknownHostException;
import java.util.Locale;
import java.util.regex.Pattern;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;

/**
 * Enforces discrete host/port structure and outbound SSRF / DNS-rebinding egress rules (C5, ADR-004).
 */
@Component
public class SsrfEgressValidator {

    private static final Pattern SAFE_HOST_PATTERN =
            Pattern.compile("^[A-Za-z0-9._:\\[\\]-]{1,255}$");

    private final AppProperties appProperties;
    private final DnsResolver dnsResolver;

    @Autowired
    public SsrfEgressValidator(AppProperties appProperties) {
        this(appProperties, InetAddress::getAllByName);
    }

    public SsrfEgressValidator(AppProperties appProperties, DnsResolver dnsResolver) {
        this.appProperties = appProperties;
        this.dnsResolver = dnsResolver;
    }

    public ResolvedTarget validateAndResolve(String rawHost, int port) {
        if (port < 1 || port > 65535) {
            throw new ConnectionSecurityException("INVALID_PORT", "Database port must be between 1 and 65535.");
        }
        if (!StringUtils.hasText(rawHost)) {
            throw new ConnectionSecurityException("INVALID_HOST", "Database host is required.");
        }

        String host = rawHost.trim();
        String upper = host.toUpperCase(Locale.ROOT);
        if (upper.contains("DESCRIPTION=")
                || upper.contains("ADDRESS=")
                || upper.contains("CONNECT_DATA=")
                || host.contains(",")
                || host.contains("/")
                || host.contains("\\")
                || host.contains("@")
                || host.contains("?")
                || host.contains(";")
                || host.contains("%")
                || !SAFE_HOST_PATTERN.matcher(host).matches()) {
            throw new ConnectionSecurityException(
                    "DISALLOWED_HOST_FORMAT",
                    "Connection host must be a single discrete hostname or IP address (raw TNS descriptors and multi-host strings are prohibited)."
            );
        }

        InetAddress[] addresses;
        try {
            addresses = dnsResolver.resolve(host);
        } catch (UnknownHostException ex) {
            throw new ConnectionSecurityException("HOST_RESOLUTION_FAILED", "Unable to resolve database hostname.");
        }

        if (addresses == null || addresses.length == 0) {
            throw new ConnectionSecurityException("HOST_RESOLUTION_FAILED", "Database hostname resolved to no addresses.");
        }

        for (InetAddress addr : addresses) {
            validateResolvedAddress(addr);
        }

        return new ResolvedTarget(host, addresses[0].getHostAddress(), port);
    }

    private void validateResolvedAddress(InetAddress addr) {
        if (addr.isAnyLocalAddress() || addr.isMulticastAddress()) {
            throw new ConnectionSecurityException(
                    "SSRF_EGRESS_BLOCKED",
                    "Target database address falls within a prohibited wildcard or multicast range."
            );
        }

        // Link-local includes 169.254.0.0/16 (cloud instance metadata 169.254.169.254) and fe80::/10
        if (addr.isLinkLocalAddress() || isCloudMetadataOrCgnat(addr)) {
            throw new ConnectionSecurityException(
                    "SSRF_EGRESS_BLOCKED",
                    "Target database address falls within a prohibited link-local or cloud metadata range."
            );
        }

        if (addr.isLoopbackAddress() && !appProperties.ssrf().allowLoopback()) {
            throw new ConnectionSecurityException(
                    "SSRF_EGRESS_BLOCKED",
                    "Loopback database targets are disabled in Web MVP egress policy."
            );
        }

        if ((addr.isSiteLocalAddress() || isUniqueLocalIpv6(addr))
                && !appProperties.ssrf().allowPrivateNetworks()) {
            throw new ConnectionSecurityException(
                    "SSRF_EGRESS_BLOCKED",
                    "Private-network database targets are disabled by server egress policy."
            );
        }
    }

    private boolean isCloudMetadataOrCgnat(InetAddress addr) {
        byte[] raw = addr.getAddress();
        if (raw.length == 4) {
            int b0 = raw[0] & 0xFF;
            int b1 = raw[1] & 0xFF;
            // 169.254.0.0/16 or 100.64.0.0/10 (carrier-grade NAT / cloud internal metadata endpoints)
            if (b0 == 169 && b1 == 254) {
                return true;
            }
            return b0 == 100 && (b1 >= 64 && b1 <= 127);
        }
        return false;
    }

    private boolean isUniqueLocalIpv6(InetAddress addr) {
        if (addr instanceof Inet6Address) {
            byte[] raw = addr.getAddress();
            // fc00::/7
            return raw.length == 16 && ((raw[0] & 0xFE) == 0xFC);
        }
        return false;
    }

    @FunctionalInterface
    public interface DnsResolver {
        InetAddress[] resolve(String host) throws UnknownHostException;
    }

    public record ResolvedTarget(String host, String pinnedIp, int port) {
    }
}
