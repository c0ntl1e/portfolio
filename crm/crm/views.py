from datetime import date, datetime, timedelta

from django.contrib import messages
from django.contrib.auth.decorators import login_required
from django.db.models import Count, Q, Sum
from django.shortcuts import get_object_or_404, redirect, render
from django.urls import reverse
from django.utils import timezone
from django.views.decorators.http import require_POST

from .forms import BookingForm, ClientForm, JobForm
from .models import Booking, Client, Job

OPEN = [Job.Status.NEW, Job.Status.IN_PROGRESS]


def _week_start(day):
    monday = day - timedelta(days=day.weekday())
    return timezone.make_aware(datetime.combine(monday, datetime.min.time()))


@login_required
def dashboard(request):
    today = timezone.localdate()
    month_start = today.replace(day=1)
    now = timezone.now()
    context = {
        'clients_count': Client.objects.count(),
        'open_jobs': Job.objects.filter(status__in=OPEN).count(),
        'month_revenue': Job.objects.filter(status=Job.Status.DONE, due_date__gte=month_start)
                                    .aggregate(s=Sum('price'))['s'] or 0,
        'pipeline': Job.objects.filter(status__in=OPEN).aggregate(s=Sum('price'))['s'] or 0,
        'overdue': Job.objects.filter(status__in=OPEN, due_date__lt=today).select_related('client'),
        'upcoming': Booking.objects.filter(start__gte=now, start__lt=now + timedelta(days=7))
                                   .select_related('client')[:8],
    }
    return render(request, 'crm/dashboard.html', context)


@login_required
def client_list(request):
    q = request.GET.get('q', '').strip()
    clients = Client.objects.annotate(job_count=Count('jobs'))
    if q:
        clients = clients.filter(Q(name__icontains=q) | Q(company__icontains=q) |
                                 Q(email__icontains=q) | Q(phone__icontains=q))
    return render(request, 'crm/client_list.html', {'clients': clients, 'q': q})


@login_required
def client_detail(request, pk):
    client = get_object_or_404(Client, pk=pk)
    return render(request, 'crm/client_detail.html', {
        'client': client,
        'jobs': client.jobs.all(),
        'bookings': client.bookings.order_by('-start')[:10],
        'total': client.jobs.filter(status=Job.Status.DONE).aggregate(s=Sum('price'))['s'] or 0,
    })


@login_required
def client_edit(request, pk=None):
    client = get_object_or_404(Client, pk=pk) if pk else None
    form = ClientForm(request.POST or None, instance=client)
    if request.method == 'POST' and form.is_valid():
        client = form.save()
        messages.success(request, 'Zapisano klienta.')
        return redirect(client)
    return render(request, 'crm/form.html', {'form': form, 'title': 'Edytuj klienta' if pk else 'Nowy klient'})


@login_required
def job_board(request):
    columns = [
        {'value': value, 'label': label, 'jobs': Job.objects.filter(status=value).select_related('client')}
        for value, label in Job.Status.choices
    ]
    return render(request, 'crm/job_board.html', {
        'columns': columns, 'statuses': Job.Status.choices, 'today': timezone.localdate(),
    })


@login_required
def job_edit(request, pk=None):
    job = get_object_or_404(Job, pk=pk) if pk else None
    initial = None if pk else {'client': request.GET.get('client')}
    form = JobForm(request.POST or None, instance=job, initial=initial)
    if request.method == 'POST' and form.is_valid():
        form.save()
        messages.success(request, 'Zapisano zlecenie.')
        return redirect('job_board')
    return render(request, 'crm/form.html', {'form': form, 'title': 'Edytuj zlecenie' if pk else 'Nowe zlecenie'})


@login_required
@require_POST
def job_status(request, pk):
    job = get_object_or_404(Job, pk=pk)
    status = request.POST.get('status')
    if status in Job.Status.values:
        job.status = status
        job.save(update_fields=['status'])
        messages.success(request, f'„{job.title}” → {job.get_status_display()}')
    return redirect('job_board')


@login_required
def calendar(request):
    try:
        week_of = date.fromisoformat(request.GET.get('tydzien', ''))
    except ValueError:
        week_of = timezone.localdate()
    start = _week_start(week_of)
    monday = start.date()
    days = [monday + timedelta(days=i) for i in range(7)]
    by_day = {d: [] for d in days}
    for b in Booking.objects.filter(start__gte=start, start__lt=start + timedelta(days=7)).select_related('client'):
        by_day[timezone.localtime(b.start).date()].append(b)
    return render(request, 'crm/calendar.html', {
        'days': [(d, by_day[d]) for d in days],
        'prev': (monday - timedelta(days=7)).isoformat(),
        'next': (monday + timedelta(days=7)).isoformat(),
        'today': timezone.localdate(),
    })


@login_required
def booking_edit(request, pk=None):
    booking = get_object_or_404(Booking, pk=pk) if pk else None
    form = BookingForm(request.POST or None, instance=booking)
    if request.method == 'POST' and form.is_valid():
        b = form.save()
        messages.success(request, 'Zapisano rezerwację.')
        week = timezone.localtime(b.start).date().isoformat()
        return redirect(f"{reverse('calendar')}?tydzien={week}")
    return render(request, 'crm/form.html', {'form': form, 'title': 'Edytuj rezerwację' if pk else 'Nowa rezerwacja'})
