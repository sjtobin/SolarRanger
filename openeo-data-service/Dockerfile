FROM mambaorg/micromamba:2.3.0

WORKDIR /app

# Create env first for build cache reuse
COPY --chown=1000:1000 --chmod=0644 environment.yml /tmp/environment.yml
RUN micromamba create -y -p /opt/conda/envs/app -f /tmp/environment.yml \
# && test -x /opt/conda/envs/app/bin/python \
  && test -x python
# && /opt/conda/envs/app/bin/python --version \
  && python --version
 && micromamba clean -a -y

# Make the env's binaries the default, so python is PID1 (no shell, no micromamba run)
ENV PATH=/opt/conda/envs/app/bin:$PATH
ENV PYTHONUNBUFFERED=1
ENV DATA_ROOT=/data

# micromamba base image runs as non-root; switch to root for /data setup.
USER root
COPY --chown=1000:1000 --chmod=0755 . /app

RUN mkdir -p /data && chown mambauser:mambauser /data
USER mambauser

VOLUME ["/data"]

# Container-level healthcheck: Redis reachable + /data writable
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD python -m openeo_worker.healthcheck || exit 1

# Single primary process (the service): the worker
CMD ["python", "-m", "openeo_worker.worker"]
