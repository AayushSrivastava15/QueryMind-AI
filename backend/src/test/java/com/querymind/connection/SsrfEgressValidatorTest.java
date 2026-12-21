package com.querymind.connection;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.querymind.common.config.AppProperties;
import java.net.InetAddress;
import org.junit.jupiter.api.Test;

class SsrfEgressValidatorTest {

    private SsrfEgressValidator validator(boolean allowLoopback, boolean allowPrivate, SsrfEgressValidator.DnsResolver resolver) {
        AppProperties props = new AppProperties(
                "test", "0.1.0", null, null, null,
                new AppProperties.Ssrf(allowLoopback, allowPrivate),
                null, null, null, null
        );
        return new SsrfEgressValidator(props, resolver);
    }

    @Test
    void blocksRawTnsMultiHostAndUrlCharacters() {
        SsrfEgressValidator v = validator(false, false, host -> new InetAddress[]{
                InetAddress.getByAddress(host, new byte[]{93, (byte) 184, (byte) 216, 34})
        });

        assertThatThrownBy(() -> v.validateAndResolve("(DESCRIPTION=(ADDRESS=(PROTOCOL=TCP)(HOST=10.0.0.1)(PORT=1521)))", 1521))
                .isInstanceOf(ConnectionSecurityException.class);
        assertThatThrownBy(() -> v.validateAndResolve("db1.example.com,db2.example.com", 5432))
                .isInstanceOf(ConnectionSecurityException.class);
        assertThatThrownBy(() -> v.validateAndResolve("db.example.com/evil", 5432))
                .isInstanceOf(ConnectionSecurityException.class);
        assertThatThrownBy(() -> v.validateAndResolve("db.example.com", 0))
                .isInstanceOf(ConnectionSecurityException.class);
    }

    @Test
    void blocksLoopbackMetadataPrivateAndDnsRebindingAddresses() {
        SsrfEgressValidator loopbackValidator = validator(false, false, host -> new InetAddress[]{
                InetAddress.getByAddress(host, new byte[]{127, 0, 0, 1})
        });
        assertThatThrownBy(() -> loopbackValidator.validateAndResolve("local.test", 5432))
                .isInstanceOf(ConnectionSecurityException.class)
                .extracting("errorCode")
                .isEqualTo("SSRF_EGRESS_BLOCKED");

        SsrfEgressValidator metadataValidator = validator(true, true, host -> new InetAddress[]{
                InetAddress.getByAddress(host, new byte[]{(byte) 169, (byte) 254, (byte) 169, (byte) 254})
        });
        // Cloud metadata 169.254.169.254 must remain blocked even if loopback/private are enabled!
        assertThatThrownBy(() -> metadataValidator.validateAndResolve("metadata.internal", 80))
                .isInstanceOf(ConnectionSecurityException.class)
                .extracting("errorCode")
                .isEqualTo("SSRF_EGRESS_BLOCKED");

        SsrfEgressValidator rebindingValidator = validator(false, false, host -> new InetAddress[]{
                InetAddress.getByAddress(host, new byte[]{93, (byte) 184, (byte) 216, 34}),
                InetAddress.getByAddress(host, new byte[]{10, 0, 0, 12})
        });
        assertThatThrownBy(() -> rebindingValidator.validateAndResolve("rebind.attacker.example", 5432))
                .isInstanceOf(ConnectionSecurityException.class);
    }

    @Test
    void allowsPublicAddressAndPinsResolvedIp() {
        SsrfEgressValidator v = validator(false, false, host -> new InetAddress[]{
                InetAddress.getByAddress(host, new byte[]{93, (byte) 184, (byte) 216, 34})
        });
        SsrfEgressValidator.ResolvedTarget resolved = v.validateAndResolve("db.partner.example", 5432);
        assertThat(resolved.host()).isEqualTo("db.partner.example");
        assertThat(resolved.pinnedIp()).isEqualTo("93.184.216.34");
        assertThat(resolved.port()).isEqualTo(5432);
    }
}
