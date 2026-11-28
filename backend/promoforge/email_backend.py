import json
from http.client import HTTPException, HTTPSConnection

from django.conf import settings
from django.core.mail.backends.base import BaseEmailBackend


class ResendDeliveryError(RuntimeError):
    def __init__(self, reason, status=None):
        super().__init__('Falha no envio pelo Resend.')
        self.reason = reason
        self.status = status


class ResendEmailBackend(BaseEmailBackend):
    def send_messages(self, email_messages):
        sent = 0
        for message in email_messages or ():
            try:
                self._send(message)
            except ResendDeliveryError:
                if not self.fail_silently:
                    raise
            else:
                sent += 1
        return sent

    def _send(self, message):
        if not settings.RESEND_API_KEY:
            raise ResendDeliveryError('missing_key')
        payload = {
            'from': message.from_email,
            'to': message.recipients(),
            'subject': message.subject,
            'text': message.body,
        }
        for content, mime_type in getattr(message, 'alternatives', ()):
            if mime_type == 'text/html':
                payload['html'] = content
                break

        connection = HTTPSConnection('api.resend.com', timeout=settings.EMAIL_TIMEOUT)
        try:
            connection.request('POST', '/emails', body=json.dumps(payload), headers={
                'Authorization': f'Bearer {settings.RESEND_API_KEY}',
                'Content-Type': 'application/json',
                'User-Agent': 'Ofertech/1.0',
            })
            with connection.getresponse() as response:
                if not 200 <= response.status < 300:
                    raise ResendDeliveryError('http_error', response.status)
        except TimeoutError:
            raise ResendDeliveryError('timeout') from None
        except (OSError, HTTPException, ValueError):
            raise ResendDeliveryError('transport') from None
        finally:
            connection.close()
