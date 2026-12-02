from datetime import datetime, timedelta

from django.contrib.auth import get_user_model
from django.test import TestCase
from django.urls import reverse
from django.utils import timezone

from .forms import BookingForm
from .models import Booking, Client, Job


class CrmTests(TestCase):
    def setUp(self):
        self.user = get_user_model().objects.create_user('u', password='pw-12345')
        self.client.login(username='u', password='pw-12345')
        self.c = Client.objects.create(name='Jan Test', company='ACME')
        self.start = timezone.make_aware(datetime(2030, 1, 7, 10, 0))
        Booking.objects.create(client=self.c, service='Konsultacja', start=self.start, duration_min=60)

    def test_pages_require_login(self):
        self.client.logout()
        resp = self.client.get(reverse('dashboard'))
        self.assertEqual(resp.status_code, 302)
        self.assertIn(reverse('login'), resp['Location'])

    def test_all_pages_render(self):
        job = Job.objects.create(client=self.c, title='Strona', price=500)
        for name, args in [('dashboard', []), ('client_list', []), ('client_detail', [self.c.pk]),
                           ('job_board', []), ('calendar', []), ('job_edit', [job.pk]),
                           ('client_new', []), ('booking_new', [])]:
            with self.subTest(name=name):
                self.assertEqual(self.client.get(reverse(name, args=args)).status_code, 200)

    def test_client_search(self):
        Client.objects.create(name='Ewa Inna')
        resp = self.client.get(reverse('client_list'), {'q': 'acme'})
        self.assertContains(resp, 'Jan Test')
        self.assertNotContains(resp, 'Ewa Inna')

    def test_booking_overlap_rejected(self):
        form = BookingForm(data={'client': self.c.pk, 'service': 'X',
                                 'start': (self.start + timedelta(minutes=30)).strftime('%Y-%m-%dT%H:%M'),
                                 'duration_min': 30})
        self.assertFalse(form.is_valid())
        self.assertIn('koliduje', str(form.non_field_errors()))

    def test_booking_back_to_back_allowed(self):
        form = BookingForm(data={'client': self.c.pk, 'service': 'X',
                                 'start': (self.start + timedelta(minutes=60)).strftime('%Y-%m-%dT%H:%M'),
                                 'duration_min': 30})
        self.assertTrue(form.is_valid(), form.errors)

    def test_job_status_change(self):
        job = Job.objects.create(client=self.c, title='Strona', price=500)
        self.client.post(reverse('job_status', args=[job.pk]), {'status': 'done'})
        job.refresh_from_db()
        self.assertEqual(job.status, Job.Status.DONE)

    def test_job_status_rejects_unknown(self):
        job = Job.objects.create(client=self.c, title='Strona', price=500)
        self.client.post(reverse('job_status', args=[job.pk]), {'status': 'hacked'})
        job.refresh_from_db()
        self.assertEqual(job.status, Job.Status.NEW)
