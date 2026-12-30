import { useEffect, useMemo, useState } from 'react'
import { BookOpen, Plus, RotateCcw, Bell, Trash2, Sparkles, ChevronLeft, ChevronRight, Download, Upload, LoaderCircle } from 'lucide-react'
import type { Word } from './types'
import { loadWords, saveWords } from './storage'
import { refreshReviewNotifications, requestNotificationPermission } from './notifications'
import { generateExampleSentences } from './ai'

type Tab = 'add' | 'review' | 'all'
const DAY = 24 * 60 * 60 * 1000

export default function App() {
  const [words, setWords] = useState<Word[]>(loadWords)
  const [tab, setTab] = useState<Tab>('add')
  const [english, setEnglish] = useState('')
  const [translations, setTranslations] = useState('')
  const [revealed, setRevealed] = useState(false)
  const [index, setIndex] = useState(0)
  const [notice, setNotice] = useState('')
  const [aiBusy, setAiBusy] = useState(false)
  const [bulkText, setBulkText] = useState('')

  const dueWords = useMemo(() => words.filter(w => w.dueAt <= Date.now()), [words])
  const current = dueWords[index]

  function update(next: Word[]) {
    setWords(next)
    saveWords(next)
    void refreshReviewNotifications(next).catch(() => {
      setNotice('So‘zlar saqlandi, lekin bildirishnomalarni yangilab bo‘lmadi.')
    })
  }

  useEffect(() => {
    void refreshReviewNotifications(words).catch(() => undefined)
    // Rebuild pending Android reminders when the app opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  async function addWord() {
    const en = english.trim()
    const tr = translations.split(/[;,\n]/).map(s => s.trim()).filter(Boolean)
    if (!en || tr.length === 0) {
      setNotice('Inglizcha so‘z va kamida bitta tarjima kiriting.')
      return
    }
    if (words.some(w => w.english.toLowerCase() === en.toLowerCase())) {
      setNotice('Bu so‘z lug‘atda bor. Takroriy nusxa qo‘shilmadi.')
      return
    }
    const added: Word = {
      id: crypto.randomUUID(), english: en, translations: tr,
      createdAt: Date.now(), dueAt: Date.now() + DAY,
      intervalDays: 1, repetitions: 0, ease: 2.5
    }
    const next = [...words, added]
    update(next)
    setEnglish('')
    setTranslations('')
    setNotice(`“${en}” saqlandi. AI gapini tayyorlayapti…`)
    setAiBusy(true)
    try {
      const sentences = await generateExampleSentences([added], next)
      const sentence = sentences[en] || sentences[en.toLowerCase()]
      if (sentence) {
        const withSentence = next.map(w => w.id === added.id ? { ...w, exampleSentence: sentence } : w)
        update(withSentence)
        setNotice(`“${en}” saqlandi va AI misol gap yaratdi.`)
      } else {
        setNotice(`“${en}” saqlandi. AI javobida bu so‘z uchun gap topilmadi.`)
      }
    } catch (error) {
      setNotice(`“${en}” saqlandi. ${error instanceof Error ? error.message : 'AI bilan bog‘lanib bo‘lmadi.'}`)
    } finally {
      setAiBusy(false)
    }
  }


  async function addBatch() {
    const lines = bulkText.split(/\r?\n/).map(line => line.trim()).filter(Boolean)
    const parsed = lines.map(line => {
      const parts = line.split('=')
      return { english: (parts.shift() || '').trim(), translations: parts.join('=').split(/[;,]/).map(x => x.trim()).filter(Boolean) }
    }).filter(x => x.english && x.translations.length)
    if (!parsed.length) {
      setNotice('Har qatorda English word = tarjima formatidan foydalaning.')
      return
    }
    const existing = new Set(words.map(w => w.english.toLowerCase()))
    const unique = parsed.filter(x => {
      const key = x.english.toLowerCase()
      if (existing.has(key)) return false
      existing.add(key)
      return true
    })
    if (!unique.length) {
      setNotice('Yangi so‘z topilmadi: barchasi lug‘atda bor yoki format noto‘g‘ri.')
      return
    }
    const now = Date.now()
    const added: Word[] = unique.map(x => ({
      id: crypto.randomUUID(), english: x.english, translations: x.translations,
      createdAt: now, dueAt: now + DAY, intervalDays: 1, repetitions: 0, ease: 2.5
    }))
    const next = [...words, ...added]
    update(next)
    setBulkText('')
    setNotice(`${added.length} ta so‘z saqlandi. AI barcha yangi so‘zlarga gap tuzyapti…`)
    setAiBusy(true)
    try {
      const sentences = await generateExampleSentences(added, next)
      const withSentences = next.map(w => {
        const sentence = sentences[w.english] || sentences[w.english.toLowerCase()]
        return sentence ? { ...w, exampleSentence: sentence } : w
      })
      update(withSentences)
      const count = added.filter(w => sentences[w.english] || sentences[w.english.toLowerCase()]).length
      setNotice(`${added.length} ta so‘z saqlandi; ${count} tasiga AI gap yaratdi.`)
    } catch (error) {
      setNotice(`${added.length} ta so‘z saqlandi. ${error instanceof Error ? error.message : 'AI bilan bog‘lanib bo‘lmadi.'}`)
    } finally {
      setAiBusy(false)
    }
  }

  async function regenerateAllSentences() {
    if (!words.length) return
    setAiBusy(true)
    setNotice('AI barcha saqlangan so‘zlaringizdan foydalanib gaplarni yangilayapti…')
    try {
      const sentences = await generateExampleSentences(words, words)
      const refreshed = words.map(w => {
        const sentence = sentences[w.english] || sentences[w.english.toLowerCase()]
        return sentence ? { ...w, exampleSentence: sentence } : w
      })
      update(refreshed)
      setNotice('Barcha so‘zlar uchun AI gaplari yangilandi.')
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'AI bilan bog‘lanib bo‘lmadi.')
    } finally {
      setAiBusy(false)
    }
  }

  async function enableNotifications() {
    const ok = await requestNotificationPermission()
    if (ok) {
      await refreshReviewNotifications(words)
      setNotice('Bildirishnomalar yoqildi. Saqlangan so‘zlar jadvali bo‘yicha eslatmalar qo‘yildi.')
    } else {
      setNotice('Bildirishnomaga ruxsat berilmadi. Telefon sozlamalaridan MEMORA uchun ruxsat bering.')
    }
  }

  function grade(quality: 'again' | 'hard' | 'good' | 'easy') {
    if (!current) return
    const next = words.map(w => {
      if (w.id !== current.id) return w
      let interval = w.intervalDays
      let repetitions = w.repetitions
      let ease = w.ease
      if (quality === 'again') { interval = 0; repetitions = 0 }
      else {
        repetitions += 1
        if (quality === 'hard') interval = Math.max(1, Math.round(interval * 1.2))
        if (quality === 'good') interval = repetitions === 1 ? 3 : Math.max(4, Math.round(interval * ease))
        if (quality === 'easy') { interval = repetitions === 1 ? 5 : Math.max(6, Math.round(interval * (ease + 0.5))); ease += 0.15 }
      }
      return {
        ...w, intervalDays: interval, repetitions, ease,
        lastReviewedAt: Date.now(),
        dueAt: Date.now() + (quality === 'again' ? 10 * 60_000 : interval * DAY)
      }
    })
    update(next)
    setRevealed(false)
    setIndex(0)
  }

  function removeWord(id: string) {
    update(words.filter(w => w.id !== id))
  }

  function exportBackup() {
    const blob = new Blob([JSON.stringify({ app: 'MEMORA', version: 2, exportedAt: new Date().toISOString(), words }, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `memora-backup-${new Date().toISOString().slice(0,10)}.json`
    a.click()
    URL.revokeObjectURL(url)
    setNotice('Zaxira nusxasi yuklab olindi.')
  }

  async function importBackup(file?: File) {
    if (!file) return
    try {
      const parsed = JSON.parse(await file.text())
      const imported = Array.isArray(parsed) ? parsed : parsed.words
      if (!Array.isArray(imported) || imported.some(w => !w.english || !Array.isArray(w.translations))) {
        throw new Error('Fayl formati MEMORA zaxira nusxasiga mos emas.')
      }
      const merged = new Map<string, Word>()
      for (const w of [...words, ...imported]) merged.set(String(w.english).toLowerCase(), w as Word)
      update([...merged.values()])
      setNotice(`${imported.length} ta so‘z zaxira nusxasidan yuklandi.`)
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Zaxira faylini o‘qib bo‘lmadi.')
    }
  }

  return <main className="app-shell">
    <header className="topbar">
      <div className="brand"><div className="brand-mark"><BookOpen size={21}/></div><div><h1>MEMORA</h1><span>Remember what matters.</span></div></div>
      <button className="icon-button" onClick={enableNotifications} aria-label="Bildirishnomalarni yoqish"><Bell size={19}/></button>
    </header>

    <section className="stats">
      <div><strong>{words.length}</strong><span>Jami so‘z</span></div>
      <div><strong>{dueWords.length}</strong><span>Takrorlash kerak</span></div>
      <div><strong>{words.filter(w => new Date(w.createdAt).toDateString() === new Date().toDateString()).length}</strong><span>Bugun qo‘shildi</span></div>
    </section>

    <nav className="tabs">
      <button className={tab === 'add' ? 'active' : ''} onClick={() => setTab('add')}><Plus size={16}/> Qo‘shish</button>
      <button className={tab === 'review' ? 'active' : ''} onClick={() => { setTab('review'); setIndex(0); setRevealed(false) }}><RotateCcw size={16}/> Takrorlash</button>
      <button className={tab === 'all' ? 'active' : ''} onClick={() => setTab('all')}><BookOpen size={16}/> Lug‘at</button>
    </nav>

    {notice && <div className="notice" role="status">{notice}<button onClick={() => setNotice('')}>×</button></div>}

    {tab === 'add' && <section className="panel">
      <div className="section-heading"><div><p className="eyebrow">YANGI KARTOCHKA</p><h2>So‘z qo‘shish</h2></div><span className="pill">Cheksiz so‘z</span></div>
      <label>English word</label>
      <input value={english} onChange={e => setEnglish(e.target.value)} placeholder="e.g. significant" onKeyDown={e => e.key === 'Enter' && addWord()}/>
      <label>Tarjimasi (bir nechta bo‘lsa vergul bilan ajrating)</label>
      <textarea value={translations} onChange={e => setTranslations(e.target.value)} placeholder="muhim, sezilarli" rows={3}/>
      <button className="primary wide" onClick={addWord} disabled={aiBusy}><Plus size={18}/> {aiBusy ? 'Saqlanmoqda…' : 'Saqlash'}</button>
      {aiBusy && <p className="hint"><LoaderCircle size={13} className="spin"/> AI barcha lug‘atingiz kontekstida qisqa inglizcha gap tuzyapti…</p>}
      <p className="hint">Har bir so‘z qurilmada saqlanadi. Takrorlash muddati javoblaringizga qarab o‘zgaradi.</p>
      <div className="ai-note"><Sparkles size={18}/><span><b>AI gaplar:</b> Gemini serveri sozlangan bo‘lsa, yangi so‘zga lug‘atingizdagi boshqa so‘zlardan foydalanib bitta ixcham B2–C1 inglizcha gap yaratadi.</span></div>
      <div className="bulk-box">
        <label>Bir yo‘la ko‘p so‘z qo‘shish</label>
        <textarea value={bulkText} onChange={e => setBulkText(e.target.value)} rows={5} placeholder={'achieve = erishmoq\nsignificant = muhim, sezilarli\nopportunity = imkoniyat'} />
        <p className="hint">Har bir qator: English word = tarjima 1, tarjima 2</p>
        <button className="primary wide" onClick={addBatch} disabled={aiBusy}><Plus size={17}/> Barchasini saqlash va AI gap tuzish</button>
      </div>
      {words.length > 0 && <button className="secondary-wide" onClick={regenerateAllSentences} disabled={aiBusy}><Sparkles size={16}/> Barcha so‘zlarning AI gaplarini yangilash</button>}
      <div className="backup-row"><button onClick={exportBackup}><Download size={15}/> Zaxira olish</button><label className="file-button"><Upload size={15}/> Zaxiradan tiklash<input type="file" accept="application/json,.json" onChange={e => void importBackup(e.target.files?.[0])}/></label></div>
    </section>}

    {tab === 'review' && <section className="panel">
      <div className="section-heading"><div><p className="eyebrow">ACTIVE RECALL</p><h2>Takrorlash</h2></div><span className="pill">{dueWords.length} ta kutilmoqda</span></div>
      {!current ? <div className="empty"><div className="empty-icon">✓</div><h3>Hozircha hammasi tayyor!</h3><p>Yangi so‘z qo‘shing yoki keyingi takrorlash vaqtini kuting.</p></div> :
      <><div className="flashcard" onClick={() => setRevealed(!revealed)} role="button" tabIndex={0} onKeyDown={e => e.key === 'Enter' && setRevealed(!revealed)}>
        <span className="eyebrow">{revealed ? 'TARJIMA' : 'ENGLISH WORD'}</span>
        <h2>{revealed ? current.translations.join(' · ') : current.english}</h2>
        {revealed && current.exampleSentence && <p className="example">{current.exampleSentence}</p>}
        <p>{revealed ? 'Yashirish uchun kartochkani bosing' : 'Tarjimani ko‘rish uchun bosing'}</p>
      </div>
      {revealed && <div className="grade-grid">
        <button onClick={() => grade('again')}><b>Again</b><small>10 daqiqa</small></button>
        <button onClick={() => grade('hard')}><b>Hard</b><small>1 kun atrofida</small></button>
        <button onClick={() => grade('good')}><b>Good</b><small>3+ kun</small></button>
        <button onClick={() => grade('easy')}><b>Easy</b><small>5+ kun</small></button>
      </div>}
      <div className="card-nav"><button onClick={() => {setIndex(Math.max(0,index-1));setRevealed(false)}} disabled={index===0}><ChevronLeft size={17}/> Oldingi</button><span>{index+1} / {dueWords.length}</span><button onClick={() => {setIndex(Math.min(dueWords.length-1,index+1));setRevealed(false)}} disabled={index>=dueWords.length-1}>Keyingi <ChevronRight size={17}/></button></div>
      </>}
    </section>}

    {tab === 'all' && <section className="panel">
      <div className="section-heading"><div><p className="eyebrow">YOUR COLLECTION</p><h2>Barcha so‘zlar</h2></div><span className="pill">{words.length} ta</span></div>
      {words.length === 0 ? <div className="empty"><h3>Hali so‘z yo‘q</h3><p>“Qo‘shish” bo‘limidan birinchi so‘zingizni kiriting.</p></div> :
        <div className="word-list">{[...words].sort((a,b)=>b.createdAt-a.createdAt).map(w=><article className="word-row" key={w.id}><div><b>{w.english}</b><span>{w.translations.join(' · ')}</span>{w.exampleSentence && <em>{w.exampleSentence}</em>}<small>Keyingi: {new Date(w.dueAt).toLocaleString()}</small></div><button className="delete" onClick={() => removeWord(w.id)} aria-label="O‘chirish"><Trash2 size={17}/></button></article>)}</div>}
    </section>}

    <footer>MEMORA · Spaced repetition vocabulary trainer</footer>
  </main>
}
