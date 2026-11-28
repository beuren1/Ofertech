import subprocess
import sys


def when_ready(server):
    server.password_reset_worker = subprocess.Popen(
        [sys.executable, 'manage.py', 'process_password_reset_emails', '--watch'],
    )


def on_exit(server):
    worker = getattr(server, 'password_reset_worker', None)
    if worker is None or worker.poll() is not None:
        return
    worker.terminate()
    try:
        worker.wait(timeout=5)
    except subprocess.TimeoutExpired:
        worker.kill()
        worker.wait()
