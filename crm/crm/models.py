from datetime import timedelta

from django.db import models
from django.urls import reverse


class Client(models.Model):
    name = models.CharField('Imię i nazwisko', max_length=120)
    company = models.CharField('Firma', max_length=120, blank=True)
    phone = models.CharField('Telefon', max_length=30, blank=True)
    email = models.EmailField('E-mail', blank=True)
    notes = models.TextField('Notatki', blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['name']
        verbose_name = 'klient'
        verbose_name_plural = 'klienci'

    def __str__(self):
        return self.name

    def get_absolute_url(self):
        return reverse('client_detail', args=[self.pk])


class Job(models.Model):
    class Status(models.TextChoices):
        NEW = 'new', 'Nowe'
        IN_PROGRESS = 'progress', 'W realizacji'
        DONE = 'done', 'Zakończone'
        CANCELLED = 'cancelled', 'Anulowane'

    client = models.ForeignKey(Client, on_delete=models.CASCADE, related_name='jobs', verbose_name='Klient')
    title = models.CharField('Tytuł', max_length=160)
    description = models.TextField('Opis', blank=True)
    status = models.CharField('Status', max_length=12, choices=Status.choices, default=Status.NEW)
    price = models.DecimalField('Kwota (zł)', max_digits=10, decimal_places=2, default=0)
    due_date = models.DateField('Termin', null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['due_date', '-created_at']
        verbose_name = 'zlecenie'
        verbose_name_plural = 'zlecenia'

    def __str__(self):
        return self.title


class Booking(models.Model):
    client = models.ForeignKey(Client, on_delete=models.CASCADE, related_name='bookings', verbose_name='Klient')
    service = models.CharField('Usługa', max_length=120)
    start = models.DateTimeField('Początek')
    duration_min = models.PositiveIntegerField('Czas (min)', default=60)
    notes = models.CharField('Uwagi', max_length=200, blank=True)

    class Meta:
        ordering = ['start']
        verbose_name = 'rezerwacja'
        verbose_name_plural = 'rezerwacje'

    def __str__(self):
        return f'{self.service} — {self.client}'

    @property
    def end(self):
        return self.start + timedelta(minutes=self.duration_min)

    def overlaps(self):
        """Other bookings that overlap this one in time."""
        qs = Booking.objects.filter(start__lt=self.end, start__gte=self.start - timedelta(days=1))
        if self.pk:
            qs = qs.exclude(pk=self.pk)
        return [b for b in qs if b.end > self.start]
