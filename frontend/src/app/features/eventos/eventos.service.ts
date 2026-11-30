import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { aFechaIso } from '../../core/i18n/fechas';
import { Evento, SolicitudEvento } from './eventos.models';

const BASE = '/api/eventos';

/** Acceso a la API de Eventos. */
@Injectable({ providedIn: 'root' })
export class EventosService {
  private readonly http = inject(HttpClient);

  /** Eventos que se cruzan con el rango de días (ambos incluidos). */
  listar(desde: Date, hasta: Date): Observable<Evento[]> {
    const params = new HttpParams().set('desde', aFechaIso(desde)).set('hasta', aFechaIso(hasta));
    return this.http.get<Evento[]>(BASE, { params });
  }

  proximos(dias: number, maximo: number): Observable<Evento[]> {
    const params = new HttpParams().set('dias', dias).set('maximo', maximo);
    return this.http.get<Evento[]>(`${BASE}/proximos`, { params });
  }

  /** Sin mensaje automático: la página avisa (con el recordatorio del Art. 71 si corresponde). */
  crear(datos: SolicitudEvento): Observable<Evento> {
    return this.http.post<Evento>(BASE, datos);
  }

  editar(id: number, datos: SolicitudEvento): Observable<Evento> {
    return this.http.put<Evento>(`${BASE}/${id}`, datos);
  }
}
