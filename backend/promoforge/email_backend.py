import json
from http.client import HTTPSConnection

from django.conf import settings
from django.core.mail.backends.base import BaseEmailBackend


class ResendEmailBackend(BaseEmailBackend):
    def send_messages(self, email_messages):
        sent = 0
        for message in email_messages:
            try:
                self._send(message)
            except Exception:
                if not self.fail_silently:
                    # Provider errors can contain message content or recipient details.
                    raise RuntimeError('Falha no envio pelo serviço de e-mail transacional.') from None
            else:
                sent += 1
        return sent

    def _send(self, message):
        if not settings.RESEND_API_KEY:
            raise ValueError('Configure RESEND_API_KEY.')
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
                    raise RuntimeError('O serviço de e-mail recusou o envio.')
        finally:
            connection.close()
