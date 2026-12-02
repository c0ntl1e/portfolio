from django.contrib import admin

from .models import Booking, Client, Job


@admin.register(Client)
class ClientAdmin(admin.ModelAdmin):
    list_display = ('name', 'company', 'phone', 'email')
    search_fields = ('name', 'company', 'email', 'phone')


@admin.register(Job)
class JobAdmin(admin.ModelAdmin):
    list_display = ('title', 'client', 'status', 'price', 'due_date')
    list_filter = ('status',)
    search_fields = ('title', 'client__name')


@admin.register(Booking)
class BookingAdmin(admin.ModelAdmin):
    list_display = ('service', 'client', 'start', 'duration_min')
    date_hierarchy = 'start'
