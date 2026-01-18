FROM python:3.11-slim

WORKDIR /app

COPY /srcs/* .

RUN pip install --no-cache-dir -r requirements.txt

CMD ["python3", "redispy.py"]
