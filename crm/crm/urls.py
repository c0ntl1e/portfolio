from django.urls import path

from . import views

urlpatterns = [
    path('', views.dashboard, name='dashboard'),
    path('klienci/', views.client_list, name='client_list'),
    path('klienci/nowy/', views.client_edit, name='client_new'),
    path('klienci/<int:pk>/', views.client_detail, name='client_detail'),
    path('klienci/<int:pk>/edytuj/', views.client_edit, name='client_edit'),
    path('zlecenia/', views.job_board, name='job_board'),
    path('zlecenia/nowe/', views.job_edit, name='job_new'),
    path('zlecenia/<int:pk>/edytuj/', views.job_edit, name='job_edit'),
    path('zlecenia/<int:pk>/status/', views.job_status, name='job_status'),
    path('kalendarz/', views.calendar, name='calendar'),
    path('kalendarz/nowa/', views.booking_edit, name='booking_new'),
    path('kalendarz/<int:pk>/edytuj/', views.booking_edit, name='booking_edit'),
]
