# Revisione indipendente del supporto RTL

**Un problema circoscritto:** in js/sutra-by-heart.js, riga 180, coverMarkup impone dir="ltr" all'intero contatore di copertina. Il contenuto proviene dal messaggio traducibile cover.chapterCount. Una traduzione che contenga parole persiane o arabe, ad esempio «فصل 01 · 51 سوترا», è un paragrafo persiano, e la direzione LTR ne allinea il testo sul margine sbagliato. Le due indicazioni numeriche sono autonomamente leggibili LTR. Usare la direzione della pagina o dir="auto" per una frase e conservare LTR per un formato composto soltanto da numeri. Un test con una vera stringa RTL, oltre alla fixture italiana, coprirebbe il caso.

Il resto dell'ispezione non ha evidenziato difetti funzionali. renderRoute seleziona la lingua effettiva prima di aggiornare lang/dir. Il passaggio dal capitolo persiano alla home italiana e a un secondo capitolo ripristina correttamente entrambe le proprietà. Le forme sanscrite, le traslitterazioni, le indicazioni fonetiche, i riferimenti numerici dei sutra, il cursore e i tempi dell'audio hanno la direzione necessaria. La descrizione italiana e le spiegazioni sono esplicitamente LTR. Il significato in italiano isola l'etichetta della lingua attiva. Gli avvisi sulla home hanno lingua e direzione per entrambi i loro testi. I nomi delle lingue sono isolati con dir="auto".

Ho rieseguito tests/rtl.cjs tramite il runtime Node del workspace. Il test delle transizioni passa. La fixture usa testo italiano in una pagina marcata come persiana. Le verifiche dell'aspetto con i file persiani e arabi reali restano da fare dopo la traduzione.

## Ricontrollo del contatore

Correzione approvata. Il test aggiornato con la stringa persiana «بخش {chapter} · {sutras}» passa con dir="auto". Un secondo controllo DOM con i veri file persiani del capitolo 2 restituisce «02 · 55» con dir="ltr" all'interno del documento RTL. Il rilievo sul contatore è risolto.
