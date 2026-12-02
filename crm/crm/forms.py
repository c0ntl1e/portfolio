from django import forms

from .models import Booking, Client, Job


class ClientForm(forms.ModelForm):
    class Meta:
        model = Client
        fields = ['name', 'company', 'phone', 'email', 'notes']
        widgets = {'notes': forms.Textarea(attrs={'rows': 3})}


class JobForm(forms.ModelForm):
    class Meta:
        model = Job
        fields = ['client', 'title', 'description', 'status', 'price', 'due_date']
        widgets = {
            'description': forms.Textarea(attrs={'rows': 3}),
            'due_date': forms.DateInput(attrs={'type': 'date'}, format='%Y-%m-%d'),
        }


class BookingForm(forms.ModelForm):
    class Meta:
        model = Booking
        fields = ['client', 'service', 'start', 'duration_min', 'notes']
        widgets = {'start': forms.DateTimeInput(attrs={'type': 'datetime-local'}, format='%Y-%m-%dT%H:%M')}

    def clean(self):
        cleaned = super().clean()
        if self.errors:
            return cleaned
        probe = Booking(pk=self.instance.pk, start=cleaned['start'], duration_min=cleaned['duration_min'])
        clash = probe.overlaps()
        if clash:
            other = clash[0]
            raise forms.ValidationError(
                f'Termin koliduje z rezerwacją „{other.service}” ({other.client}) '
                f'o {other.start:%H:%M}.'
            )
        return cleaned
