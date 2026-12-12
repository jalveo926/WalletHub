FROM debian:bookworm-slim
RUN apt-get update \
    && apt-get install -y --no-install-recommends openssh-server iproute2 iputils-ping dnsutils openssl passwd \
    && rm -rf /var/lib/apt/lists/* \
    && useradd --create-home --shell /bin/bash wallethub \
    && mkdir -p /run/sshd /etc/ssh/host_keys /home/wallethub/.ssh \
    && chown -R wallethub:wallethub /home/wallethub/.ssh \
    && chmod 700 /home/wallethub/.ssh
COPY --chmod=755 entrypoint.sh /usr/local/bin/entrypoint.sh
COPY sshd_config /etc/ssh/sshd_config
EXPOSE 22
ENTRYPOINT ["/usr/local/bin/entrypoint.sh"]
