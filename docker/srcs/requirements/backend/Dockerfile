FROM debian:bookworm

WORKDIR /app

RUN apt-get update && apt-get install -y python3 \

	python3-pip \
	python3-fastapi \
	python3-uvicorn

COPY ./tools/main.py .

# uvicorn is installed but not in $PATH
# run with "python3 -m"
CMD ["python3", "-m", "uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8000"] 
