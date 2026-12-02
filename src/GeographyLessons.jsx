import { useEffect, useMemo, useState } from 'react'
import { ArrowRight, BookOpen, Check, ChevronLeft, Clock3, Compass, Layers, Play, RotateCcw, Save, X, Zap } from 'lucide-react'
import { supabase } from './auth/supabase.js'

function normalizeLesson(row) {
  const sections = (row.content?.sections || []).map(section => ({
    title: section.title || row.topic || 'Onderdeel',
    icon: Compass,
    explanation: String(section.explanation || ''),
    example: String(section.example || '')
  })).filter(section => section.explanation.trim() || section.example.trim())

  if (!sections.length && String(row.description || '').trim()) {
    sections.push({
      title: row.topic || 'Uitleg',
      icon: Compass,
      explanation: String(row.description).trim(),
      example: ''
    })
  }
  if (!sections.length) return null

  const wordCount = sections.reduce((total, section) =>
    total + (section.explanation + ' ' + section.example).trim().split(/\s+/).filter(Boolean).length, 0)

  return {
    id: row.id,
    title: row.title,
    subtitle: row.description || row.topic || row.subject || 'Lees deze les op je eigen tempo.',
    intro: row.description || 'Bekijk de uitleg en voorbeelden in deze les.',
    subject: row.subject || 'Algemeen',
    topic: row.topic || sections[0]?.title || 'Algemeen',
    level: row.level || 'Alle niveaus',
    difficulty: row.difficulty || 'Basis',
    target_class: row.target_class || '',
    target_school: row.target_school || '',
    created_by: row.created_by || null,
    duration: Math.max(2, Math.ceil(wordCount / 180)) + ' min',
    sections
  }
}

const progressKey = id => 'leerkompas:lessonProgress:' + id
const readProgress = id => {
  try { return JSON.parse(localStorage.getItem(progressKey(id)) || 'null') } catch { return null }
}
const saveProgress = (id, value) => {
  try {
    localStorage.setItem(progressKey(id), JSON.stringify(value))
    window.dispatchEvent(new CustomEvent('leerkompas:data-changed'))
  } catch { /* De les blijft in het huidige scherm beschikbaar. */ }
}
const clearProgress = id => {
  try { localStorage.removeItem(progressKey(id)); window.dispatchEvent(new CustomEvent('leerkompas:data-changed')) } catch { /* Geen opgeslagen voortgang om te wissen. */ }
}
const normalizeText = value => String(value || '').trim().toLocaleLowerCase('nl-NL')
const profileLevelMatch = (item, profile) => {
  if (!profile?.level || item.level === 'Alle niveaus' || normalizeText(item.level) === normalizeText(profile.level)) return true
  if (item.level === 'Onderbouw' || item.level === 'Bovenbouw') {
    const year = Number(String(profile.className || '').match(/^\s*(\d+)/)?.[1])
    if (!year) return true
    return item.level === (year <= 3 ? 'Onderbouw' : 'Bovenbouw')
  }
  return false
}
const goalMatch = (item, profile) => {
  const ignored = new Set(['voor', 'halen', 'mijn', 'beter', 'betere', 'leren', 'meer', 'goed', 'goede', 'zijn', 'met', 'van', 'een', 'het', 'de', 'en', 'op', 'om', 'dat', 'wil', 'kan', 'hebben', 'tijd'])
  const terms = normalizeText(profile?.goal).split(/[^a-z0-9À-ÿ]+/i).filter(term => term.length > 3 && !ignored.has(term))
  const lessonText = normalizeText([item.title, item.subtitle, item.subject, item.topic, item.intro].join(' '))
  return terms.some(term => lessonText.includes(term))
}

export default function GeographyLessons({ completedLessons = [], onComplete, onActiveChange, onCatalogLoaded, onLibraryViewChange, profile, libraryView = 'personal' }) {
  const [catalogLessons, setCatalogLessons] = useState([])
  const [personalLessons, setPersonalLessons] = useState([])
  const [savedLessonIds, setSavedLessonIds] = useState([])
  const [currentUserId, setCurrentUserId] = useState(null)
  const [libraryBusyIds, setLibraryBusyIds] = useState([])
  const [libraryNotice, setLibraryNotice] = useState('')
  const [catalogLoading, setCatalogLoading] = useState(true)
  const [catalogError, setCatalogError] = useState('')
  const [searchTerm, setSearchTerm] = useState('')
  const [subjectFilter, setSubjectFilter] = useState('alles')
  const [topicFilter, setTopicFilter] = useState('alles')
  const [levelFilter, setLevelFilter] = useState(() => profile?.level ? 'mijn-niveau' : 'alles')
  const [statusFilter, setStatusFilter] = useState('alles')
  const [difficultyFilter, setDifficultyFilter] = useState('alles')
  const [selectedLesson, setSelectedLesson] = useState(null)
  const [progress, setProgress] = useState(null)
  const [active, setActive] = useState(false)
  const [sectionIndex, setSectionIndex] = useState(0)
  const [showStartChoice, setShowStartChoice] = useState(false)
  const [showStopConfirm, setShowStopConfirm] = useState(false)
  const [finished, setFinished] = useState(false)

  useEffect(() => {
    let cancelled = false
    const load = async () => {
      if (!supabase) { setCatalogLoading(false); return }
      const { data: authData, error: authError } = await supabase.auth.getUser()
      const userId = authData?.user?.id
      if (authError || !userId) { if (!cancelled) { setCatalogError('Log in om je persoonlijke en openbare lesbibliotheek te bekijken.'); setCatalogLoading(false) }; return }
      const [publicResult, ownResult, savedResult] = await Promise.all([
        supabase.from('lesson_catalog').select('*').eq('is_public', true).eq('publish_status', 'approved').order('created_at', { ascending: false }),
        supabase.from('lesson_catalog').select('*').eq('created_by', userId).order('created_at', { ascending: false }),
        supabase.from('personal_lesson_library').select('lesson_id').eq('user_id', userId)
      ])
      if (cancelled) return
      const loadError = publicResult.error || ownResult.error || savedResult.error
      if (loadError) setCatalogError('De lesbibliotheek kon niet volledig worden geladen: ' + loadError.message)
      else {
        const savedIds = (savedResult.data || []).map(row => row.lesson_id)
        const savedRowsResult = savedIds.length ? await supabase.from('lesson_catalog').select('*').in('id', savedIds) : { data: [], error: null }
        if (cancelled) return
        if (savedRowsResult.error) setCatalogError('Opgeslagen openbare lessen konden niet worden geladen: ' + savedRowsResult.error.message)
        const publicRows = publicResult.data || []
        const ownRows = ownResult.data || []
        const personalById = new Map([...ownRows, ...(savedRowsResult.data || [])].map(row => [row.id, row]))
        const normalizedLessons = publicRows.map(normalizeLesson).filter(Boolean)
        const personalNormalized = [...personalById.values()].map(normalizeLesson).filter(Boolean)
        const lessonIds = [...new Set([...normalizedLessons, ...personalNormalized].map(lesson => String(lesson.id)))]
        setCurrentUserId(userId)
        setSavedLessonIds(savedIds)
        setCatalogLessons(normalizedLessons)
        setPersonalLessons(personalNormalized)
        try {
          const prefix = 'leerkompas:lessonProgress:'
          Object.keys(localStorage).filter(key => key.startsWith(prefix)).forEach(key => {
            if (!lessonIds.includes(key.slice(prefix.length))) localStorage.removeItem(key)
          })
          window.dispatchEvent(new CustomEvent('leerkompas:data-changed'))
        } catch { /* Voortgang opruimen mag het laden van lessen niet blokkeren. */ }
        onCatalogLoaded?.(lessonIds)
      }
      setCatalogLoading(false)
    }
    load()
    return () => { cancelled = true }
  }, [])

  const lessons = libraryView === 'public' ? catalogLessons : personalLessons
  const addToPersonalLibrary = async item => {
    if (!currentUserId || savedLessonIds.includes(item.id) || item.created_by === currentUserId) return
    setLibraryBusyIds(ids => [...ids, item.id]); setLibraryNotice('')
    const { error } = await supabase.from('personal_lesson_library').insert({ user_id: currentUserId, lesson_id: item.id })
    setLibraryBusyIds(ids => ids.filter(id => id !== item.id))
    if (error) setCatalogError('Toevoegen aan je bibliotheek is niet gelukt: ' + error.message)
    else { setSavedLessonIds(ids => [...ids, item.id]); setPersonalLessons(rows => rows.some(row => row.id === item.id) ? rows : [...rows, item]); setLibraryNotice('Les toegevoegd aan Mijn lesbibliotheek.') }
  }
  const removeFromPersonalLibrary = async item => {
    if (!currentUserId || item.created_by === currentUserId) return
    setLibraryBusyIds(ids => [...ids, item.id]); setLibraryNotice('')
    const { error } = await supabase.from('personal_lesson_library').delete().eq('user_id', currentUserId).eq('lesson_id', item.id)
    setLibraryBusyIds(ids => ids.filter(id => id !== item.id))
    if (error) setCatalogError('Verwijderen uit je bibliotheek is niet gelukt: ' + error.message)
    else { setSavedLessonIds(ids => ids.filter(id => id !== item.id)); setPersonalLessons(rows => rows.filter(row => row.id !== item.id)); setLibraryNotice('Les verwijderd uit Mijn lesbibliotheek. De openbare les blijft bestaan.') }
  }
  const section = selectedLesson?.sections?.[sectionIndex]
  const totalSections = selectedLesson?.sections?.length || 0
  const percent = finished ? 100 : totalSections ? Math.round((sectionIndex / totalSections) * 100) : 0

  useEffect(() => {
    document.body.classList.toggle('lesson-open', active)
    return () => document.body.classList.remove('lesson-open')
  }, [active])

  useEffect(() => {
    if (active && !finished && selectedLesson) saveProgress(selectedLesson.id, { sectionIndex, updatedAt: new Date().toISOString() })
  }, [active, finished, selectedLesson, sectionIndex])

  const begin = (restart = false, item = selectedLesson) => {
    if (!item) return
    const saved = !restart ? readProgress(item.id) : null
    const savedIndex = Number(saved?.sectionIndex) || 0
    const nextIndex = Math.min(Math.max(0, savedIndex), Math.max(0, item.sections.length - 1))
    setSelectedLesson(item)
    setProgress(saved)
    setSectionIndex(nextIndex)
    setFinished(false)
    setActive(true)
    onActiveChange?.(true)
    setShowStartChoice(false)
  }

  const requestStart = item => {
    const saved = readProgress(item.id)
    setSelectedLesson(item)
    setProgress(saved)
    setShowStartChoice(true)
  }

  const stopLesson = () => {
    if (selectedLesson) saveProgress(selectedLesson.id, { sectionIndex, updatedAt: new Date().toISOString() })
    setProgress(selectedLesson ? readProgress(selectedLesson.id) : null)
    setActive(false)
    onActiveChange?.(false)
    setShowStopConfirm(false)
  }

  const nextSection = () => {
    if (!selectedLesson) return
    if (sectionIndex + 1 < selectedLesson.sections.length) {
      setSectionIndex(value => value + 1)
      return
    }
    setFinished(true)
    clearProgress(selectedLesson.id)
    setProgress(null)
    onComplete?.(selectedLesson.id)
  }

  const subjectOptions = [...new Set(lessons.map(item => item.subject).filter(Boolean))]
  const topicOptions = [...new Set(lessons.map(item => item.topic).filter(Boolean))]
  const levelOptions = [...new Set(lessons.map(item => item.level).filter(Boolean))]
  const difficultyOptions = [...new Set(lessons.map(item => item.difficulty).filter(Boolean))]
  const visibleLessons = lessons.filter(item => {
    const search = normalizeText(searchTerm)
    const matchesSearch = !search || [item.title, item.subtitle, item.subject, item.topic, item.description].some(value => normalizeText(value).includes(search))
    const matchesSubject = subjectFilter === 'alles' || item.subject === subjectFilter
    const matchesTopic = topicFilter === 'alles' || item.topic === topicFilter
    const matchesLevel = levelFilter === 'alles' || (levelFilter === 'mijn-niveau' ? profileLevelMatch(item, profile) : item.level === levelFilter)
    const matchesStatus = statusFilter === 'alles' || (statusFilter === 'afgerond' ? completedLessons.includes(item.id) : !completedLessons.includes(item.id))
    const matchesDifficulty = difficultyFilter === 'alles' || item.difficulty === difficultyFilter
    const matchesClass = !item.target_class || normalizeText(item.target_class) === normalizeText(profile?.className)
    const matchesSchool = !item.target_school || normalizeText(item.target_school) === normalizeText(profile?.school)
    return matchesSearch && matchesSubject && matchesTopic && matchesLevel && matchesStatus && matchesDifficulty && matchesClass && matchesSchool
  }).sort((a, b) => Number(goalMatch(b, profile)) - Number(goalMatch(a, profile)) || Number(profileLevelMatch(b, profile)) - Number(profileLevelMatch(a, profile)))

  if (finished) return <section className="panel lesson-player lesson-fullscreen"><div className="lesson-complete"><span className="complete-icon"><Check size={38}/></span><h2>Je hebt de les afgerond</h2><p>Je hebt alle uitleg en voorbeelden in deze les bekeken.</p><div className="complete-xp"><Zap size={20}/><strong>{completedLessons.includes(selectedLesson?.id) ? 'Les opnieuw gelezen' : '20 XP verdiend'}</strong></div><button className="primary-btn" onClick={() => { setActive(false); onActiveChange?.(false); setFinished(false); setSelectedLesson(null) }}>Terug naar mijn lessen</button></div></section>

  if (!active) return (
    <div>
      <section className="lesson-intro panel">
        <div><span className="panel-kicker">{libraryView === 'public' ? 'ONTDEK NIEUWE LESSEN' : 'JOUW PERSOONLIJKE BIBLIOTHEEK'}</span><h2>{libraryView === 'public' ? 'Openbare lesbibliotheek' : 'Mijn lesbibliotheek'}</h2><p>{libraryView === 'public' ? 'Ontdek lessen die door de community zijn gepubliceerd en voeg ze toe aan je eigen bibliotheek.' : 'Hier staan je zelfgemaakte lessen en alle openbare lessen die je hebt toegevoegd.'}</p>{profile?.goal && libraryView !== 'public' && <small className="muted">Jouw leerdoel: {profile.goal}</small>}</div>
        <strong><Clock3 size={16}/> Minimaal 10 min per dag</strong>
        <div className="lesson-library-tabs" role="group" aria-label="Kies je lesbibliotheek">
          <button type="button" className={libraryView==='personal'?'active':''} aria-pressed={libraryView==='personal'} onClick={()=>onLibraryViewChange?.('personal')}>Mijn lesbibliotheek</button>
          <button type="button" className={libraryView==='public'?'active':''} aria-pressed={libraryView==='public'} onClick={()=>onLibraryViewChange?.('public')}>Openbare lesbibliotheek</button>
        </div>
      </section>
      <section className="lesson-filters panel">
        <div className="lesson-filter-heading"><div><span className="panel-kicker">{libraryView === 'public' ? 'OPENBARE LESSEN' : 'MIJN LESSEN'}</span><strong>{libraryView === 'public' ? 'Zoek openbare lessen' : 'Zoek in je bibliotheek'}</strong></div><span>{visibleLessons.length} {visibleLessons.length === 1 ? 'les gevonden' : 'lessen gevonden'}</span></div>
        <input className="lesson-filter-search" value={searchTerm} onChange={e => setSearchTerm(e.target.value)} placeholder="Zoek op lestitel of onderwerp..." aria-label="Zoek lessen" />
        <div className="lesson-filter-controls">
          <label>Vak<select value={subjectFilter} onChange={e => setSubjectFilter(e.target.value)}><option value="alles">Alle vakken</option>{subjectOptions.map(value => <option key={value}>{value}</option>)}</select></label>
          <label>Onderwerp<select value={topicFilter} onChange={e => setTopicFilter(e.target.value)}><option value="alles">Alle onderwerpen</option>{topicOptions.map(value => <option key={value}>{value}</option>)}</select></label>
          <label>Niveau<select value={levelFilter} onChange={e => setLevelFilter(e.target.value)}><option value="mijn-niveau">Mijn niveau ({profile?.level || 'niet ingesteld'})</option><option value="alles">Alle niveaus</option>{levelOptions.map(value => <option key={value}>{value}</option>)}</select></label>
          <label>Moeilijkheid<select value={difficultyFilter} onChange={e => setDifficultyFilter(e.target.value)}><option value="alles">Alle moeilijkheden</option>{difficultyOptions.map(value => <option key={value}>{value}</option>)}</select></label>
          <label>Voortgang<select value={statusFilter} onChange={e => setStatusFilter(e.target.value)}><option value="alles">Alle lessen</option><option value="niet-afgerond">Nog te doen</option><option value="afgerond">Afgerond</option></select></label>
        </div>
      </section>
      {catalogLoading && <div className="panel lesson-empty-filter">Lessen laden…</div>}
      {catalogError && <div className="panel lesson-empty-filter">{catalogError}</div>}
      {libraryNotice && <div className="panel lesson-library-notice">{libraryNotice}</div>}
      {!catalogLoading && visibleLessons.map(item => {
        const saved = readProgress(item.id)
        const isRecommended = profileLevelMatch(item, profile)
        const sectionCount = item.sections.length
        return <article className="lesson-tile panel" key={item.id}>
          <div className="lesson-tile-top"><span className="lesson-emoji"><Compass size={27}/></span><span className="lesson-number">{item.subject.toUpperCase()} · {item.level.toUpperCase()} · {item.difficulty.toUpperCase()}</span></div>
          <h3>{item.title}</h3><p>{item.subtitle}</p><p className="lesson-preview-copy">{item.intro}</p>
          <div className="lesson-preview-list">{item.sections.map((part, index) => <div className="lesson-preview-row" key={part.title}><span>{index + 1}</span><Compass size={17}/><div><strong>{part.title}</strong><small>Uitleg en voorbeelden</small></div><Check size={15}/></div>)}</div>
          <div className="lesson-preview-foot"><span><BookOpen size={15}/> {sectionCount} {sectionCount === 1 ? 'onderdeel' : 'onderdelen'}</span><span><Zap size={15}/> 20 XP na afronding</span></div>
          <div className="lesson-tile-tags"><span>{item.mode === 'minigame' ? 'Minigame' : 'Normale les'}</span>{isRecommended && <span>Past bij jouw niveau</span>}{goalMatch(item, profile) && <span>Sluit aan op je leerdoel</span>}{item.target_class && <span>{item.target_class}</span>}</div>
          {completedLessons.includes(item.id) && <p className="lesson-done-note"><Check size={15}/> Deze les is al afgerond. Je kunt de uitleg opnieuw bekijken.</p>}
          <div className="lesson-library-actions">
            <button className="primary-btn" onClick={() => requestStart(item)}>{saved ? 'Verder lezen' : completedLessons.includes(item.id) ? 'Opnieuw lezen' : 'Les bekijken'} <ArrowRight size={16}/></button>
            {libraryView === 'public' && item.created_by !== currentUserId && !savedLessonIds.includes(item.id) && <button className="soft-btn" disabled={libraryBusyIds.includes(item.id)} onClick={() => addToPersonalLibrary(item)}>{libraryBusyIds.includes(item.id) ? 'Toevoegen…' : 'Toevoegen aan mijn bibliotheek'}</button>}
            {libraryView === 'public' && (item.created_by === currentUserId || savedLessonIds.includes(item.id)) && <span className="lesson-library-state">{item.created_by === currentUserId ? 'Je eigen les' : 'Staat in Mijn lesbibliotheek'}</span>}
            {libraryView === 'personal' && item.created_by === currentUserId && <span className="lesson-library-state">Zelfgemaakt</span>}
            {libraryView === 'personal' && item.created_by !== currentUserId && <button className="soft-btn" disabled={libraryBusyIds.includes(item.id)} onClick={() => removeFromPersonalLibrary(item)}>{libraryBusyIds.includes(item.id) ? 'Verwijderen…' : 'Uit mijn bibliotheek verwijderen'}</button>}
          </div>
        </article>
      })}
      {!catalogLoading && !visibleLessons.length && <div className="panel lesson-empty-filter">{libraryView === 'public' ? 'Er zijn nog geen openbare lessen die bij deze filters passen. Probeer andere zoekwoorden of filters.' : 'Je bibliotheek is nog leeg. Maak zelf een les of voeg lessen toe vanuit de openbare lesbibliotheek.'}</div>}
      {showStartChoice && selectedLesson && <div className="modal-backdrop" role="presentation"><section className="modal lesson-choice-modal" role="dialog" aria-modal="true" aria-labelledby="lesson-choice-title"><button className="modal-close" onClick={() => setShowStartChoice(false)} aria-label="Sluiten"><X size={18}/></button><span className="panel-kicker">JOUW LEESSESSIE</span><h2 id="lesson-choice-title">{progress ? 'Verder lezen?' : 'Klaar om te beginnen?'}</h2><p>{progress ? 'Je kunt verdergaan bij het onderdeel waar je bent gebleven.' : 'Bekijk de uitleg en voorbeelden in je eigen tempo.'}</p><button className="primary-btn" onClick={() => begin(false, selectedLesson)}>{progress ? 'Verder lezen' : 'Les starten'} <ArrowRight size={16}/></button>{progress && <button className="google-submit" onClick={() => begin(true, selectedLesson)}><RotateCcw size={15}/> Opnieuw beginnen</button>}</section></div>}
    </div>
  )

  const Icon = section?.icon || Compass
  return (
    <section className="panel lesson-player lesson-fullscreen">
      <div className="lesson-player-top">
        <button className="text-btn" onClick={() => setShowStopConfirm(true)}><ChevronLeft size={15}/> Les stoppen</button>
        <span className="panel-kicker">{selectedLesson?.subject?.toUpperCase()} · ONDERDEEL {sectionIndex + 1} VAN {totalSections}</span>
      </div>
      <div className="lesson-progress"><span style={{ width: percent + '%' }}/></div>
      <div className="lesson-player-meta"><span>{section?.title}</span><span>Onderdeel {sectionIndex + 1} van {totalSections}</span></div>
      <div className="lesson-hero"><span><Icon size={34}/></span><div><span className="panel-kicker">LEES OP JE EIGEN TEMPO</span><h2>{section?.title}</h2></div></div>
      <div className="lesson-explanation">
        {section?.explanation && <p>{section.explanation}</p>}
        {section?.example && <div className="lesson-example"><strong>Voorbeeld om te onthouden</strong><p>{section.example}</p></div>}
      </div>
      <div className="lesson-stage-foot">
        <span><BookOpen size={15}/> Bekijk de uitleg en het voorbeeld. Ga verder wanneer je klaar bent.</span>
        <button className="primary-btn" onClick={nextSection}>{sectionIndex + 1 === totalSections ? 'Les afronden' : 'Volgend onderdeel'} <ArrowRight size={16}/></button>
      </div>
      {showStopConfirm && <div className="modal-backdrop" role="presentation"><section className="modal lesson-choice-modal" role="dialog" aria-modal="true" aria-labelledby="stop-lesson-title"><button className="modal-close" onClick={() => setShowStopConfirm(false)} aria-label="Sluiten"><X size={18}/></button><span className="panel-kicker">LES PAUZEREN</span><h2 id="stop-lesson-title">Wil je deze les stoppen?</h2><p>Je voortgang tot hier wordt opgeslagen. De volgende keer kun je verdergaan waar je gebleven was of opnieuw beginnen.</p><button className="primary-btn" onClick={stopLesson}><Save size={16}/> Stoppen en voortgang bewaren</button><button className="google-submit" onClick={() => setShowStopConfirm(false)}>Verder met de les</button></section></div>}
    </section>
  )
}
