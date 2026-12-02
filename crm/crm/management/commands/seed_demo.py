"""Fill the database with demo data: python manage.py seed_demo"""
import random
from datetime import datetime, time, timedelta
from decimal import Decimal

from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand
from django.utils import timezone

from crm.models import Booking, Client, Job

CLIENTS = [
    ('Anna Kowalska', 'Salon Urody Bella', '600 111 222'),
    ('Piotr Nowak', 'Auto-Serwis Nowak', '601 222 333'),
    ('Katarzyna Wiśniewska', '', '602 333 444'),
    ('Tomasz Wójcik', 'Kamieniarstwo Wójcik', '603 444 555'),
    ('Magdalena Kamińska', 'Kwiaciarnia Magnolia', '604 555 666'),
    ('Marek Lewandowski', 'Lewandowski Budownictwo', '605 666 777'),
    ('Joanna Zielińska', 'Biuro Rachunkowe JZ', '606 777 888'),
    ('Paweł Szymański', '', '607 888 999'),
]
JOBS = ['Strona wizytówka', 'Sklep internetowy', 'Aktualizacja WordPress', 'Logo i identyfikacja',
        'Integracja płatności', 'Formularz rezerwacji', 'Pozycjonowanie lokalne', 'Newsletter miesięczny',
        'Naprawa formularza kontaktowego', 'Migracja na nowy hosting']
SERVICES = ['Konsultacja', 'Spotkanie projektowe', 'Szkolenie z panelu', 'Odbiór projektu', 'Rozmowa telefoniczna']
ASCII = str.maketrans('ąćęłńóśźż', 'acelnoszz')


class Command(BaseCommand):
    help = 'Create demo user (demo/demo1234) and sample clients, jobs and bookings.'

    def handle(self, *args, **opts):
        rnd = random.Random(7)
        User = get_user_model()
        if not User.objects.filter(username='demo').exists():
            User.objects.create_user('demo', password='demo1234')

        Booking.objects.all().delete()
        Job.objects.all().delete()
        Client.objects.all().delete()

        today = timezone.localdate()
        clients = []
        for name, company, phone in CLIENTS:
            first, last = name.lower().split()
            email = f"{first}.{last}@example.com".translate(ASCII)
            clients.append(Client.objects.create(name=name, company=company, phone=phone, email=email,
                                                 notes='Woli kontakt telefoniczny.' if rnd.random() < .3 else ''))

        statuses = [Job.Status.NEW] * 3 + [Job.Status.IN_PROGRESS] * 4 + [Job.Status.DONE] * 5 + [Job.Status.CANCELLED]
        for _ in range(16):
            status = rnd.choice(statuses)
            offset = rnd.randint(-today.day + 1, -1) if status == Job.Status.DONE and today.day > 1 else rnd.randint(-10, 25)
            Job.objects.create(client=rnd.choice(clients), title=rnd.choice(JOBS), status=status,
                               price=Decimal(rnd.choice([300, 450, 600, 800, 1200, 1500, 2500])),
                               due_date=today + timedelta(days=offset))

        tz = timezone.get_current_timezone()
        monday = today - timedelta(days=today.weekday())
        made = 0
        for day in range(-7, 14):
            d = monday + timedelta(days=day)
            if d.weekday() >= 5:
                continue
            for h in sorted(rnd.sample(range(9, 17), k=rnd.randint(0, 3))):
                Booking.objects.create(client=rnd.choice(clients), service=rnd.choice(SERVICES),
                                       start=timezone.make_aware(datetime.combine(d, time(h, rnd.choice([0, 30]))), tz),
                                       duration_min=rnd.choice([30, 45, 60]))
                made += 1

        self.stdout.write(self.style.SUCCESS(
            f'Demo data: {len(clients)} clients, {Job.objects.count()} jobs, {made} bookings. Login: demo / demo1234'))
