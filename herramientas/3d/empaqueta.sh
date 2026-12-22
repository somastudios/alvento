#!/bin/bash
# Pasa a la página una película ya terminada. uso: pk.sh manta_h | manta_v | bandera | cosido | giro_X | foto_X (después de su giro) | tendedero | camina_X
cd "$(dirname "$0")"; P="python3"; D=../../peli
revisa(){ $P - "$@" <<'Y'
import sys,glob,cv2
mal=0
for c in sys.argv[1:]:
    c,n=c.split(':'); fs=sorted(glob.glob(f'final/{c}/[0-9]*.png'))
    for f in fs:
        i=cv2.imread(f,-1)
        if i is None or i.shape[2]!=4: mal+=1; print('dañado',f)
    if len(fs)!=int(n): mal+=1; print(c,'tiene',len(fs),'de',n)
sys.exit(1 if mal else 0)
Y
}
foto(){ $P - "$@" <<'Y'
import sys; from PIL import Image
f,s,w,q=sys.argv[1:5]; i=Image.open(f).convert('RGBA'); w=int(w); i=i.resize((w,round(w*i.height/i.width)),Image.LANCZOS); (i.convert('RGB') if len(sys.argv)>5 else i).save(s,quality=int(q),method=6); import os; print(s,round(os.path.getsize(s)/1024),'KB')
Y
}
case $1 in
 manta_h) revisa manta_h:78 || exit 1; $P empaca.py video final/manta_h $D/manta-h.mp4 1280 720 crf=${2:-28} preset=slow g=11 bf=0 mascara=lado; foto final/manta_h/0049.png $D/manta-h-fin.webp 1280 62 rgb; foto final/manta_h/0000.png $D/manta-h.webp 1280 60 rgb;;
 manta_v) revisa manta_v:78 || exit 1; $P empaca.py video final/manta_v $D/manta-v.mp4 720 1440 crf=${2:-27} preset=slow g=11 bf=0 mascara=lado; foto final/manta_v/0049.png $D/manta-v-fin.webp 720 62 rgb; foto final/manta_v/0000.png $D/manta-v.webp 720 60 rgb;;
 bandera) revisa bandera:96 || exit 1; $P empaca.py video final/bandera $D/bandera.mp4 1120 720 crf=${2:-27} preset=slow g=48; foto final/bandera/0000.png $D/bandera.webp 1120 78; cp web/bandera.malla $D/bandera.malla;;
 cosido) revisa cosido_gris:72 espalda_gris:56 || exit 1; $P empaca.py serie final/cosido_gris,final/espalda_gris $D/cosido-g.bin 1400 0 q=${2:-75} foto=$D/cosido.webp cual=0; $P empaca.py serie final/cosido_gris,final/espalda_gris $D/cosido-m.bin 900 0 recorte=0.9 q=${2:-75};;
 giro_*) X=${1#giro_}; X=${X/_/-}; revisa $1:72 || exit 1; [[ $X = pants* ]] && L=pluma=.17; $P empaca.py serie final/$1 $D/giro-$X.bin 0 0 caja=auto q=${2:-78} $L; $P empaca.py serie final/$1 $D/giro-$X-m.bin 0 0 caja=auto alto=560 cada=2 q=${3:-72} $L;;
 foto_*) X=${1#foto_}; X=${X/_/-}; revisa $1:8 || exit 1; [[ $X = pants* ]] && L=pluma=.17; $P empaca.py alta final/$1 $D 0 0 id=$X q=${2:-88} $L;;
 tendedero) revisa tendedero_negro:86 || exit 1; $P empaca.py serie final/tendedero_negro $D/tendedero-g.bin 1350 0 q=${2:-76} foto=$D/tendedero.webp cual=2; $P empaca.py serie final/tendedero_negro $D/tendedero-m.bin 720 0 recorte=0.8 centro=.63 q=${2:-76};;
 camina_*) X=${1#camina_}; F=$1; revisa $1:105 || exit 1; [ $X = gris ] && Q="24 25" || Q="${2:-27} ${3:-28}"; set -- $Q; for r in "g 864 1152 $1" "m 720 960 $2"; do set -- $r; $P empaca.py video final/$F $D/camina-$X-$1.mp4 $2 $3 crf=$4 preset=slow g=15 bf=0 pluma=.06; done; $P -c "import sys; sys.argv=['x','pluma=.06']; import empaca as e; b=e.webp(e.lee('final/$F/0000.png',900,1200),66); open('$D/camina-$X.webp','wb').write(b); print('cartel',len(b)//1024,'KB')";;
esac
