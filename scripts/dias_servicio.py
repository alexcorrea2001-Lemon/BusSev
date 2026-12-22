"""Qué horario circula cada día, según el calendario oficial del GTFS. Lo usan los autobuses, el metro y Cercanías.

- «Normal» de cada día de la semana: el juego de servicios que más se repite, sin contar festivos ni vísperas (con un
  calendario de pocas semanas en Navidad, el jueves «normal» de Cercanías salía ser el de Nochebuena).
- Días especiales: las fechas en las que circula otra cosa (24, 25 y 31 de diciembre, Reyes, puentes, Feria…). Se compara
  el HORARIO de verdad (línea, sentido y hora de cada viaje), no el nombre del servicio, que puede cambiar sin más.
"""
import collections, datetime, os

DIAS = ['lun', 'mar', 'mie', 'jue', 'vie', 'sab', 'dom']
def fecha(t): return datetime.date(int(t[:4]), int(t[4:6]), int(t[6:8]))
def hoy():
    h = os.environ.get('BUSSEV_HOY')   # solo para las pruebas
    return datetime.date.fromisoformat(h) if h else datetime.date.today()

def pascua(y):
    a, b, c = y % 19, y // 100, y % 100
    d, e = b // 4, b % 4
    g = (8 * b + 13) // 25
    h = (19 * a + b - d - g + 15) % 30
    i, k = c // 4, c % 4
    l = (32 + 2 * e + 2 * i - h - k) % 7
    m = (a + 11 * h + 22 * l) // 451
    n = h + l - 7 * m + 114
    return datetime.date(y, n // 31, n % 31 + 1)
FIJOS = {(1, 1), (1, 6), (2, 28), (5, 1), (8, 15), (10, 12), (11, 1), (12, 6), (12, 8), (12, 25)}
def raro(d):
    """Festivo, traslado al lunes o víspera con servicio recortado: no sirve para saber qué es un día normal"""
    if (d.month, d.day) in FIJOS | {(12, 24), (12, 31), (1, 5)}: return True
    if d.weekday() == 0 and ((d - datetime.timedelta(days=1)).month, (d - datetime.timedelta(days=1)).day) in FIJOS: return True
    return (d - pascua(d.year)).days in (-3, -2, 17, 60)   # Jueves y Viernes Santo, miércoles de Feria y Corpus

def activos_por_dia(cal, exc, usados=None):
    act = collections.defaultdict(set)
    sem = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday']
    for c in cal:
        if usados is not None and c['service_id'] not in usados: continue
        try: d, fin = fecha(c['start_date']), fecha(c['end_date'])
        except (KeyError, ValueError): continue
        while d <= fin:
            if c.get(sem[d.weekday()]) == '1': act[d].add(c['service_id'])
            d += datetime.timedelta(days=1)
    for e in exc:
        if usados is not None and e['service_id'] not in usados: continue
        try: d = fecha(e['date'])
        except (KeyError, ValueError): continue
        if e.get('exception_type') == '1': act[d].add(e['service_id'])
        elif e.get('exception_type') == '2': act[d].discard(e['service_id'])
    return act

def normales(act, desde=None, hasta=None):
    dentro = {d: ss for d, ss in act.items() if ss and (desde is None or d >= desde) and (hasta is None or d <= hasta)}
    if not dentro: dentro = {d: ss for d, ss in act.items() if ss}   # calendario viejo: todo el periodo
    if not dentro: return None
    limpio = {t: collections.Counter() for t in DIAS}
    for d, ss in dentro.items():
        if not raro(d): limpio[DIAS[d.weekday()]][frozenset(ss)] += 1
    # Si de un laborable solo hay días raros, vale lo de otro laborable; si no hay ninguno, lo que haya
    todo = {t: collections.Counter() for t in DIAS}
    for d, ss in dentro.items(): todo[DIAS[d.weekday()]][frozenset(ss)] += 1
    out = {}
    for t in DIAS:
        c = limpio[t]
        if not c and todo[t] and t in DIAS[:5]: c = next((limpio[x] for x in ('mie', 'mar', 'jue', 'lun', 'vie') if limpio[x]), c)
        c = c or todo[t]
        if c: out[t] = set(c.most_common(1)[0][0])
    return out

def grupos_de(norm):
    """Días de la semana con los mismos servicios van juntos: ([servicios de cada grupo], {día: nº de grupo})"""
    if not norm: return [None], {t: 0 for t in DIAS}
    gr, dg = [], {}
    for t in DIAS:
        if t not in norm: continue
        ss = frozenset(norm[t])
        if ss not in gr: gr.append(ss)
        dg[t] = gr.index(ss)
    return [set(x) for x in gr], dg

def especiales(act, norm, viajes, fin=None, meses=3, maximo=20):
    """viajes: [(service_id, clave_de_línea, minuto_de_salida)].
    Devuelve ({fecha: ficha}, {ficha: servicios}, desde, hasta). La ficha es 'lun'…'dom' si ese día circula como otro
    día de la semana (un festivo entre semana: 'dom'), 'eN' si es un horario especial, o 'vN' si solo cambia algún viaje."""
    if not norm: return {}, {}, None, None
    por_serv = collections.defaultdict(list)
    for sv, k, m in viajes: por_serv[sv].append((k, m))
    memo = {}
    def firma(ss):
        ss = frozenset(ss)
        if ss not in memo: memo[ss] = tuple(sorted(x for sv in ss for x in por_serv.get(sv, ())))
        return memo[ss]
    f_norm = {t: firma(ss) for t, ss in norm.items()}
    # La ventana va por meses enteros (desde el 1 de este mes): si se moviera cada día, cada día habría «datos nuevos»
    # que publicar y que bajar en el móvil sin que hubiera cambiado nada.
    h = hoy(); ini = h.replace(day=1); m = h.month - 1 + meses
    limite = datetime.date(h.year + m // 12, m % 12 + 1, 1) - datetime.timedelta(days=1)
    ultimo = max((d for d, ss in act.items() if ss), default=None)
    if ultimo is None or ultimo < ini: return {}, {}, None, None
    # El último día del archivo suele venir a medias (Cercanías publica unas semanas y ese día faltan trenes): no se mira
    tope = min(x for x in (ultimo - datetime.timedelta(days=1), fin, limite) if x)
    esp, fichas, nuevas = {}, {}, {}
    d = ini
    while d <= tope:
        t, f = DIAS[d.weekday()], firma(act.get(d, set()))
        if not f:   # un día sin ningún servicio es un hueco del archivo (siempre circula algo): la regla de siempre
            if raro(d) and 'dom' in norm and (d.month, d.day) not in {(12, 24), (12, 31), (1, 5)}: esp[d.isoformat()] = 'dom'
        elif f != f_norm.get(t):
            igual = next((x for x in (['dom', 'sab'] if raro(d) else []) + DIAS if f and f_norm.get(x) == f), None)
            if igual: esp[d.isoformat()] = igual
            else:
                if f not in nuevas:
                    if len(nuevas) >= maximo: tope = d - datetime.timedelta(days=1); break   # más allá, lo normal
                    b = f_norm.get(t, ())
                    # ¿Se nota? Cambia al menos un 8 % de los viajes (los que sobran y los que faltan)
                    dif = sum(((collections.Counter(f) - collections.Counter(b)) + (collections.Counter(b) - collections.Counter(f))).values())
                    nuevas[f] = ('e' if dif >= 0.08 * max(1, len(b) + len(f)) else 'v') + str(len(nuevas) + 1)
                    fichas[nuevas[f]] = set(act.get(d, set()))
                esp[d.isoformat()] = nuevas[f]
        d += datetime.timedelta(days=1)
    return esp, fichas, ini.isoformat(), tope.isoformat()

def compactar(v, base):
    """Los horarios especiales que son iguales que otro ya guardado se apuntan con su número (ocupa mucho menos)"""
    out = list(v)
    for i in range(base, len(out)):
        for j in range(i):
            if not isinstance(out[j], int) and out[j] == v[i]: out[i] = j; break
    return out
