# reglas.py: números en cifra y NO/SIN en mayúsculas. Lo usan prep2.py (texto) y mete.py (HTML, trozo a trozo)
import re
N=dict(dos=2,tres=3,cuatro=4,cinco=5,seis=6,siete=7,ocho=8,nueve=9,diez=10,once=11,doce=12,quince=15,veinte=20,treinta=30,cien=100)
FU=r'(?:«[^»]*»)'
RN=re.compile(FU+r'|\b(?:[Cc]inco reglas|[Tt]res ochos|dos terceras partes|de dos en dos|cada dos por tres|un tercio \(1/3\)|3 y 2 en las dos|Los dos, 18)\b|\b([Uu]n)(\s)solo\b(?!\s*(?:$|[.,;:]))|\b([Uu]na)(\s)sola\b(?!\s*(?:$|[.,;:]))|\b([Mm]edia\shora)\b|\b([Dd]os\stercios)\b|\b([Uu]n\stercio)\b|\b(dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|once|doce|quince|veinte|treinta|cien)\b(?!\sy\s(?:un|dos|tres|cuatro|cinco)\b)|\b([Mm]ás)(\s)de(?=\s\d)',re.I)
def num(s,nudo=False):
    def g(m):
        if m[1]:return '1'+m[2]+'solo'
        if m[3]:return '1'+m[4]+'sola'
        if m[5]:return '30 minutos'
        if m[6]:return '2/3'
        if m[7]:return '1/3'
        if m[8]:
            w=m[8].lower();return m[0] if nudo and w in('ocho','nueve') else str(N[w])
        if m[9]:return '+'+m[10]+'de'
        return m[0]
    return RN.sub(g,s)
RM=re.compile(FU+r'|\bsin\s+fin\b|\bno\s+(?:ferros|cohesiv|soltar|aleado|polares|reinhal|discriminatorio|conductor|metales)\w*|\bsin\s+(?:cohesión|discriminación|dificultad|embargo)|\bo\s+no(?=\s+al\b|\?|$)|\b(?:para|por)\s+no\b|\b(no|sin|nunca|excepto|salvo)\b',re.I)
may=lambda s:RM.sub(lambda m:m[0].upper() if m[1] else m[0],s)
