FROM python:3.11-slim

WORKDIR /app

COPY ./tools/* .
  
RUN pip install --no-cache-dir -r requirements.txt

# uvicorn is installed but not in $PATH
# run with "python3 -m"
CMD ["python3", "-m", "uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8000"] 

