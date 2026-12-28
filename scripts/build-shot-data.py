# Genera dist/shot-data.js con los datos verificados de docs/ficha-fuentes/golf-data.json.
# Uso: python3 scripts/build-shot-data.py dist/shot-data.js
import json,sys
import os
R=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','docs','ficha-fuentes','golf-data.json')
d=json.load(open(R))
src={s['id']:s for s in d['sources']}
def S(*ids):
    for i in ids: assert src[i].get('verified') is True,(i,'no verificado')
    return list(ids)
row=lambda label,value,*ids:{'label':label,'value':value,'src':S(*ids)}
long_iron=[row('Posición de la bola','Justo por delante del centro de la base','GM_BALLPOS'),
           row('Ancho de base','Cerca del ancho de los hombros, unos 5 cm más estrecha que con el driver','GOLFCOM_COMPLETE','GM_STANCE'),
           row('Reparto del peso','Por igual entre ambos pies, sintiéndolo por delante de los tobillos','GM_WEIGHT')]
short_iron=[row('Posición de la bola','Apenas por delante del centro de la base','GM_STANCE'),
           row('Ancho de base','Cerca del ancho de los hombros, unos 5 cm más estrecha que con el driver','GOLFCOM_COMPLETE','GM_STANCE'),
           row('Reparto del peso','Por igual entre ambos pies, sintiéndolo por delante de los tobillos','GM_WEIGHT')]
club={
 'driver':[row('Posición de la bola','Justo por dentro del talón del pie delantero','GM_BALLPOS','GM_STANCE'),
           row('Ancho de base','Algo más ancha que los hombros; demasiado ancha limita el giro','GOLFCOM_COMPLETE','GM_STANCE','GOLFCOM_DRIVERSTANCE'),
           row('Reparto del peso','Bastante uniforme, con la columna levemente inclinada en dirección contraria al objetivo. Las fuentes consultadas no dan un porcentaje','GM_WEIGHT')],
 'wood':[row('Posición de la bola','Adelantada, pero menos que con el driver','GM_BALLPOS'),
         row('Ancho de base','Cuanto más largo el palo, más ancha la base; demasiado ancha limita el giro y el cambio de apoyo','GM_STANCE','GOLFCOM_DRIVERSTANCE')],
 'i5':long_iron,'i6':long_iron,'iron':short_iron,
 'wedge':[row('Ancho de base','Cerca del ancho de los hombros en swing completo; más estrecha cuanto más corto es el golpe','GM_STANCE'),
          row('Manos y varilla','Con palos cortos, el mango y la varilla se inclinan levemente hacia el objetivo','GOLFCOM_COMPLETE')]
}
hand='(para diestros; si eres zurdo, invierte el lado)'
hands_gap=row('Manos y muslos','Una mano abierta entre el extremo del mango y los muslos, la misma con todos los palos','GOLFCOM_FORTIFY','GOLFCOM_STENZEL_SETUP','GM_STANDDIST')
for k in ('driver','wood','i5','wedge'): club[k].append(hands_gap)
club['iron']=club['iron']+[hands_gap]
scene={
 'up':[row('Hombros','Paralelos a la pendiente: hombro trasero más bajo, y así hasta el final','GOLFCOM_UNEVEN'),
       row('Posición de la bola','Algo más adelantada','GOLFCOM_UNEVEN'),
       row('Reparto del peso','La mayor parte en el pie de abajo (el trasero), en la preparación y durante el swing','GOLFCOM_UNEVEN'),
       row('Palo','Toma un palo más: la bola sale más alta','GOLFCOM_UNEVEN')],
 'down':[row('Hombros','Inclinados con la pendiente, y así hasta el impacto','GOLFCOM_UNEVEN'),
         row('Reparto del peso','La mayor parte sobre la pierna delantera; mantenlo y gira alrededor de ese pie','GOLFCOM_UNEVEN'),
         row('Reparto del peso','Cerca del 75 % en el pie delantero (el de abajo)','GOLFCOM_DOWNHILL'),
         row('Posición de la bola','Al inclinarte con la pendiente queda, en la práctica, entre el centro y atrás','GOLFCOM_UNEVEN'),
         row('Vuelo esperado','Sale más baja y rueda más','GOLFCOM_UNEVEN')],
 'above':[row('Agarre','Baja las manos en el mango, casi hasta el metal','GOLFCOM_UNEVEN'),
          row('Palo','Uno o dos palos más, porque el palo queda más corto','GOLFCOM_UNEVEN')],
 'below':[row('Agarre','Toma el mango en su extremo: la bola está más lejos','GOLFCOM_UNEVEN'),
          row('Dirección','La bola tiende a irse a la derecha; apunta a la izquierda del objetivo '+hand,'GOLFCOM_UNEVEN')],
 'bunker':[row('Cara del palo','Abierta para usar el rebote de la suela; no es obligatorio abrirla, pero nunca cerrarla','GOLFCOM_CAMPBELL','GOLFCOM_BUNKER_STENZEL'),
           row('Reparto del peso','Cerca del 80 % en la pierna delantera, mantenido durante todo el swing','GOLFCOM_CAMPBELL'),
           row('Entrada en la arena','Unos 5 cm detrás de la bola según Campbell; 7–10 cm según DeChambeau. Los instructores difieren','GOLFCOM_CAMPBELL','GOLFCOM_BRYSON'),
           row('Varilla','Sin inclinación hacia el objetivo, salvo en arena compacta','GOLFCOM_BUNKER_STENZEL')],
 'fairbunker':[row('Contacto','Bola primero y luego un poco de arena; no intentes recogerla limpia','GOLFCOM_FWBUNKER'),
               row('Posición de la bola','En el centro o ligeramente atrás','GOLFCOM_FWBUNKER'),
               row('Palo','Con loft suficiente para superar el labio','GOLFCOM_FWBUNKER'),
               row('Reparto del peso','Cerca del 60 % en el lado delantero durante todo el swing','GM_FAIRBUNKER')],
 'rough':[row('Posición de la bola','En rough profundo con wedge, cerca de una bola por detrás del centro','GM_BALLPOS')],
 'tree':[row('Plan','Elige la salida segura bajo las ramas antes de elegir el palo','GOLFCOM_UNDERTREE'),
         row('Posición de la bola','En el centro de la base','GOLFCOM_UNDERTREE'),
         row('Swing','Medio swing compacto, con subida y terminación iguales y cortas, para mantener la bola baja','GOLFCOM_UNDERTREE'),
         row('Reparto del peso','Entre el 60 y el 65 % en el pie delantero, y ahí se queda durante el swing','GM_PUNCH')],
 'fringe':[row('Base','Estrecha, con el pie delantero unos centímetros atrás (base abierta)','GOLFCOM_CHIP_SIECKMANN'),
           row('Reparto del peso','Cerca del 60 % en el pie delantero','GOLFCOM_CHIP_SIECKMANN'),
           row('Varilla','Inclinada 6–8° hacia el objetivo según Sieckmann; Stenzel prefiere apenas una ligera inclinación, con el mango frente al centro del cuerpo','GOLFCOM_CHIP_SIECKMANN','GOLFCOM_CHIP_STENZEL'),
           row('Posición de la bola','En el centro o ligeramente atrás','GOLFCOM_CHIP_SIECKMANN','GOLFCOM_CHIP_STENZEL')],
 'green':[row('Posición de la bola','Justo por delante del centro de la base, para golpear la bola apenas en ascenso','GM_BALLPOS'),
          row('Distancia a la bola','Unas dos cabezas de putter entre la bola y la línea de las puntas de los pies, con los ojos sobre la bola','GOLFCOM_PUTT')]
}
# Vuelo: TrackMan 2023 (una sola versión por tabla).
rows={'driver':'driver','3w':'3wood','5w':'5wood','5i':'5iron','6i':'6iron','7i':'7iron','8i':'8iron','9i':'9iron','pw':'PW'}
def clubs(tour):
    c=d['flight'][tour]['TM2023']['clubs']; out={}
    for k,v in rows.items():
        if v not in c: continue
        x=c[v]; out[k]={'clubSpeed':x['clubSpeed_mph'],'attack':x['attackAngle_deg'],'ballSpeed':x['ballSpeed_mph'],'smash':x['smashFactor'],
          'launch':x['launchAngle_deg'],'spin':x['spinRate_rpm'],'height':x['maxHeight_yd'],'land':x['landAngle_deg'],'carry':x['carry_yd']}
    return out
assert d['flight']['pga']['TM2023']['verified'] and d['flight']['lpga']['TM2023']['verified']
flight={'fields':[{'key':'clubSpeed','label':'Velocidad del palo','unit':'mph'},{'key':'attack','label':'Ángulo de ataque','unit':'deg'},
  {'key':'ballSpeed','label':'Velocidad de la bola','unit':'mph'},{'key':'smash','label':'Eficiencia (smash)','unit':'ratio'},
  {'key':'launch','label':'Ángulo de salida','unit':'deg'},{'key':'spin','label':'Efecto (spin)','unit':'rpm'},
  {'key':'height','label':'Altura máxima','unit':'yd'},{'key':'land','label':'Ángulo de caída','unit':'deg'},{'key':'carry','label':'Distancia de vuelo','unit':'yd'}],
  'tours':[{'name':'PGA Tour 2023','source':'TM2023','year':2023,'clubs':clubs('pga')},{'name':'LPGA Tour 2023','source':'TM2023','year':2023,'clubs':clubs('lpga')}],
  'note':'Promedios de TrackMan para profesionales (datos de 2023, publicados en 2024). Sirven como referencia de calidad de contacto y de trayectoria, no como meta de distancia para un aficionado.'}
mechanics={
 'top':[{'label':'Separación hombros–caderas medida','value':'44,2° (velocidad de bola baja), 49,5° (media) y 59,1° (alta) en 100 golfistas aficionados con driver; solo la separación, no el giro total, distinguió a los grupos (Myers et al., 2008)','src':S('MYERS2008')},
        {'label':'Giro medido en la parte alta','value':'Torso 94,0–104,0° y pelvis 44,9–49,8°, según el grupo (Myers et al., 2008)','src':S('MYERS2008')}],
 'impact':[{'label':'Giro medido en el impacto','value':'Pelvis 29,4–38,3° y torso 20,3–25,2° girados hacia el objetivo, según el grupo de velocidad (Myers et al., 2008); las diferencias entre grupos no fueron significativas','src':S('MYERS2008')}],
 'tempo':[{'label':'Ritmo subida : bajada','value':'Cerca de 3 : 1. En 12 profesionales medidos con sensores, entre 2,5 y 3,5 : 1, con una subida de 0,7–0,8 s (Grober y Cholewicki, 2006, preprint). El 3 : 1 proviene del conteo de fotogramas de Novosel y Garrity (2004)','src':S('GROBER2006','NOVOSEL2004'),'basis':'medición'}]
}
used=set()
for group in (club,scene):
    for rows_ in group.values():
        for r in rows_: used.update(r['src'])
for t in flight['tours']: used.add(t['source'])
for g in mechanics.values():
    for r in g: used.update(r['src'])
sources={}
for i in sorted(used):
    s=src[i]; apa=s['apa7']
    url=s.get('url')
    sources[i]={'apa':apa,'url':url or ''}
data={'generated':'2026-12-20','sources':sources,'flight':flight,'setup':{'club':club,'scene':scene},'mechanics':mechanics}
out='/* Green79 · Datos con fuente para la ficha técnica (generado el 2026-12-20 a partir de fuentes abiertas y verificadas).\n * Convenciones: recomendaciones de instructores. Mediciones: TrackMan 2023, Myers et al. (2008), Grober y Cholewicki (2006). */\nglobalThis.Green79ShotData='+json.dumps(data,ensure_ascii=False,indent=1)+';\n'
open(sys.argv[1],'w').write(out)
print('fuentes',len(sources))
