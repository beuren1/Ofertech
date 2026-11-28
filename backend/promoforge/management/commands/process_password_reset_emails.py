import logging
from time import sleep

from django.conf import settings
from django.core.management.base import BaseCommand, CommandError
from django.db import InterfaceError, OperationalError, close_old_connections

from ...auth_security import process_reset_deliveries

logger = logging.getLogger(__name__)


class Command(BaseCommand):
    help = 'Processa a fila de e-mails de redefinição de senha da Ofertech.'

    def add_arguments(self, parser):
        parser.add_argument('--watch', action='store_true')
        parser.add_argument('--limit', type=int, default=25)

    def handle(self, *args, **options):
        if not 1 <= options['limit'] <= 100:
            raise CommandError('Informe um limite entre 1 e 100.')
        logger.info('auth.password_reset_worker_started backend=%s watch=%s', settings.EMAIL_BACKEND, options['watch'])
        if settings.EMAIL_BACKEND == settings.RESEND_EMAIL_BACKEND and not settings.RESEND_API_KEY:
            logger.warning('auth.password_reset_mail_configuration_missing')
        if not options['watch']:
            process_reset_deliveries(limit=options['limit'])
            return
        while True:
            try:
                close_old_connections()
                process_reset_deliveries(limit=options['limit'])
            except (InterfaceError, OperationalError):
                logger.warning('auth.password_reset_queue_unavailable')
            try:
                sleep(5)
            except KeyboardInterrupt:
                return
