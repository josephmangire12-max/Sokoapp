FROM python:3.12-slim
WORKDIR /app
COPY server.py /app/
COPY public /app/public
ENV PYTHONUNBUFFERED=1
CMD ["python", "server.py"]
