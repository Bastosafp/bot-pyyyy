"""Endereço real de quem está jogando, atrás da Cloudflare e do nginx."""
import ipaddress

# https://www.cloudflare.com/ips (conferido em 02/01/2027)
CLOUDFLARE = tuple(map(ipaddress.ip_network, (
    "173.245.48.0/20 103.21.244.0/22 103.22.200.0/22 103.31.4.0/22 141.101.64.0/18 108.162.192.0/18 190.93.240.0/20 188.114.96.0/20 "
    "197.234.240.0/22 198.41.128.0/17 162.158.0.0/15 104.16.0.0/13 104.24.0.0/14 172.64.0.0/13 131.0.72.0/22 "
    "2400:cb00::/32 2606:4700::/32 2803:f800::/32 2405:b500::/32 2405:8100::/32 2a06:98c0::/29 2c0f:f248::/32").split()))


def _ip(texto):
    try:
        return ipaddress.ip_address(str(texto or "").strip())
    except ValueError:
        return None


def ip_do_jogador(pedido):
    """Só acredita no cabeçalho de quem pode escrevê-lo: o nginx local põe X-Real-IP, a Cloudflare põe CF-Connecting-IP."""
    ip = _ip(pedido.remote_addr)
    if ip and ip.is_loopback:
        ip = _ip(pedido.headers.get("X-Real-IP")) or ip
        if any(ip in rede for rede in CLOUDFLARE):
            ip = _ip(pedido.headers.get("CF-Connecting-IP")) or ip
    if ip and ip.version == 6:  # a casa toda recebe um bloco /64: trocar o final não pode zerar a conta
        ip = ipaddress.ip_network((ip, 64), strict=False).network_address
    return str(ip or "unknown")
