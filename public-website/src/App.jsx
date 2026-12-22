
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, BadgeCheck, BookOpen, CalendarDays, CheckCircle2, Clock3, GraduationCap, HandHelping, IndianRupee, LogIn, Mail, MapPin, MessageCircle, MessageSquareQuote, MonitorCheck, Phone, QrCode, Star, UserRound } from 'lucide-react';
import ChatWidget from './components/ChatWidget';
import CodeTerminal from './components/CodeTerminal';
import useScrollReveal from './components/useScrollReveal';
import { getCourse, getCourses, getFeaturedCourses, getSettings, getTestimonials, submitAdmission, submitDemoBooking, submitEnquiry } from './lib/api';

const contactDefaults = { instituteName: 'DS Computer Institute', phone: '7679004777', whatsapp: '8327587395', email: 'dscidqg@gmail.com', address: 'Thana Road, Dhupguri, West Bengal', openingHours: 'Mon-Sat, 9:00 AM to 7:00 PM', attendanceRule: '80% attendance required for certificate', certificateRule: 'Certificate after course completion and exam' };
const categories = [
  { title: 'Computer Application', text: 'Office tools, typing, digital work, and computer fundamentals.', image: '/images/project-application.png', alt: 'Computer application practice screen' },
  { title: 'Programming', text: 'Logic building and beginner-friendly coding practice.', image: '/images/project-programming.png', alt: 'Programming practice on a computer' },
  { title: 'Web Development', text: 'Responsive websites, forms, frontend basics, and web projects.', image: '/images/project-web.png', alt: 'Web development project screen' },
  { title: 'Accounting', text: 'Accounting software practice and business document workflows.', image: '/images/project-application.png', alt: 'Computer application and accounting practice' },
  { title: 'Hardware & Networking', text: 'Computer hardware basics, setup, and network fundamentals.', image: '/images/classroom-learning.png', alt: 'Classroom computer learning session' }
];
const heroSlides = [
  { src: '/images/institute-hero.png', alt: 'Students learning computers with instructor guidance' },
  { src: '/images/classroom-learning.png', alt: 'Classroom practical computer learning session' },
  { src: '/images/project-programming.png', alt: 'Programming practice on a computer' },
  { src: '/images/project-web.png', alt: 'Web development project practice on a computer' }
];
const navItems = [{ href: '/', label: 'Home' }, { href: '/courses', label: 'Courses' }, { href: '/about', label: 'About' }, { href: '/contact', label: 'Contact' }];
const studentPortalUrl = (import.meta.env.VITE_STUDENT_PORTAL_URL || '/student').replace(/\/+$/, '');
const fieldLabels = { name: 'Full name', phone: 'Phone number', email: 'Email', interestedCourse: 'Interested course', message: 'Message', preferredDate: 'Preferred date', preferredTime: 'Preferred time', guardianName: 'Guardian name', whatsapp: 'WhatsApp number', address: 'Address' };
const heroFeatures = ['Practical Classes', 'Beginner Friendly', 'Free Demo Available'];
// Real approved records should use: { id, studentName, courseName, reviewText, rating, photo, verified }.
const testimonialRecords = [
  // Add only after genuine course, review, rating and permission are supplied.
];
const SHOW_TESTIMONIAL_DEMO = import.meta.env.DEV;
const TESTIMONIAL_DEMO_BADGE_LABEL = SHOW_TESTIMONIAL_DEMO ? 'Demo Preview' : '';
const TESTIMONIAL_CARD_DEMO_LABEL = SHOW_TESTIMONIAL_DEMO ? 'Preview only' : '';
const TESTIMONIAL_PENDING_REVIEW_LABEL = SHOW_TESTIMONIAL_DEMO ? 'Review content pending' : '';
// Development-only visual preview. Never publish demo records as genuine testimonials.
const demoTestimonialRecords = SHOW_TESTIMONIAL_DEMO ? [
  {
    id: 'demo-rahul-saha',
    studentName: 'Rahul Saha',
    courseName: '',
    reviewText: '',
    rating: null,
    photo: '/images/testimonials/Rahul Saha.png',
    verified: false,
    isDemo: true
  },
  {
    id: 'demo-samir-barman',
    studentName: 'Samir Barman',
    courseName: '',
    reviewText: '',
    rating: null,
    photo: '/images/testimonials/Samir Barman.png',
    verified: false,
    isDemo: true
  },
  {
    id: 'demo-priti-das',
    studentName: 'Priti Das',
    courseName: '',
    reviewText: '',
    rating: null,
    photo: '/images/testimonials/Priti Das.png',
    verified: false,
    isDemo: true
  },
  {
    id: 'demo-payel-roy',
    studentName: 'Payel Roy',
    courseName: '',
    reviewText: '',
    rating: null,
    photo: '/images/testimonials/Payel Roy.png',
    verified: false,
    isDemo: true
  },
  {
    id: 'demo-bimal-mondal',
    studentName: 'Bimal Mondal',
    courseName: '',
    reviewText: '',
    rating: null,
    photo: '/images/testimonials/Bimal Mondal.png',
    verified: false,
    isDemo: true
  }
] : [];

function normalizeSettings(settings) { const merged = { ...contactDefaults, ...(settings || {}) }; return { ...merged, instituteName: merged.instituteName || merged.name || contactDefaults.instituteName, phone: merged.phone || merged.callNumber || contactDefaults.phone, whatsapp: merged.whatsapp || merged.whatsappNumber || contactDefaults.whatsapp, email: merged.email || contactDefaults.email, address: merged.address || merged.location || contactDefaults.address, openingHours: merged.openingHours || contactDefaults.openingHours }; }
function normalizeCourse(course) { return { ...course, id: course.id || course._id || course.slug || course.title, title: course.title || course.name || 'Course', slug: course.slug || course.id || course._id || '', shortDescription: course.shortDescription || course.description || 'Practical course details will be updated by the institute.', duration: course.duration || 'Contact institute', fee: course.fee ?? '', category: course.category || 'Course', mode: course.mode || 'Contact institute', certificate: Boolean(course.certificate), highlights: Array.isArray(course.highlights) ? course.highlights : [], syllabus: Array.isArray(course.syllabus) ? course.syllabus : [] }; }
function formatFee(fee) { if (fee === 0) return 'Free'; if (!fee) return 'Contact for fee'; if (typeof fee === 'number') return `Rs. ${fee.toLocaleString('en-IN')}`; return fee; }
function getCourseTheme(course = {}) {
  const source = `${course.category || ''} ${course.title || ''}`.toLowerCase();
  if (source.includes('python')) return 'python';
  if (source.includes('java') || source.includes('programming') || source.includes('coding')) return 'java';
  if (source.includes('web') || source.includes('html') || source.includes('css') || source.includes('javascript')) return 'web';
  if (source.includes('account') || source.includes('tally') || source.includes('gst')) return 'accounting';
  if (source.includes('hardware') || source.includes('network')) return 'hardware';
  if (source.includes('advanced') || source.includes('diploma') || source.includes('adca')) return 'diploma';
  if (source.includes('application') || source.includes('computer') || source.includes('office') || source.includes('basic')) return 'application';
  return 'fallback';
}
function phoneDigits(value) { return String(value || '').replace(/\D/g, ''); }
function phoneHref(settings) { return `tel:${settings.phone}`; }
function whatsappHref(settings, message = 'I want to know about DS Computer Institute courses.') { const digits = phoneDigits(settings.whatsapp || settings.phone); const number = digits.length === 10 ? `91${digits}` : digits; return `https://wa.me/${number}?text=${encodeURIComponent(message)}`; }
function emailHref(settings) { return `mailto:${settings.email}`; }
function fieldIcon(field) { return { name: UserRound, guardianName: UserRound, phone: Phone, whatsapp: MessageCircle, email: Mail, interestedCourse: BookOpen, preferredDate: CalendarDays, preferredTime: Clock3, message: MessageCircle, address: MapPin }[field] || null; }
function featureIcon(title) { const value = String(title || '').toLowerCase(); if (value.includes('practical')) return MonitorCheck; if (value.includes('beginner') || value.includes('course guidance')) return GraduationCap; if (value.includes('certificate')) return BadgeCheck; if (value.includes('qr')) return QrCode; return HandHelping; }
function pathFromLocation() { return window.location.pathname || '/'; }
function navigateTo(path) { window.history.pushState({}, '', path); window.dispatchEvent(new PopStateEvent('popstate')); window.scrollTo({ top: 0, behavior: 'smooth' }); }
function Link({ href, className = '', children, onClick, ...props }) { return <a href={href} className={className} onClick={(event) => { if (href.startsWith('/')) { event.preventDefault(); navigateTo(href); } onClick?.(event); }} {...props}>{children}</a>; }

export default function App() {
  const [path, setPath] = useState(pathFromLocation());
  const [settings, setSettings] = useState(contactDefaults);
  const [courses, setCourses] = useState([]);
  const [featuredCourses, setFeaturedCourses] = useState([]);
  const [loadingCourses, setLoadingCourses] = useState(true);
  const [apiNotice, setApiNotice] = useState('');
  useScrollReveal(path);

  useEffect(() => { const onRoute = () => setPath(pathFromLocation()); window.addEventListener('popstate', onRoute); return () => window.removeEventListener('popstate', onRoute); }, []);
  useEffect(() => { let active = true; Promise.allSettled([getCourses(), getFeaturedCourses(), getSettings()]).then(([courseResult, featuredResult, settingsResult]) => { if (!active) return; let publicCourses = []; if (courseResult.status === 'fulfilled') { publicCourses = Array.isArray(courseResult.value) ? courseResult.value.map(normalizeCourse) : []; setCourses(publicCourses); } else setApiNotice('Course information could not be loaded right now.'); if (featuredResult.status === 'fulfilled') { const values = Array.isArray(featuredResult.value) ? featuredResult.value : []; setFeaturedCourses(values.map(normalizeCourse)); } else setFeaturedCourses(publicCourses.slice(0, 6)); if (settingsResult.status === 'fulfilled' && settingsResult.value) setSettings(normalizeSettings(settingsResult.value)); else if (courseResult.status === 'fulfilled') setApiNotice('Institute contact settings are using verified public defaults.'); setLoadingCourses(false); }); return () => { active = false; }; }, []);

  const courseSlug = path.startsWith('/courses/') ? decodeURIComponent(path.split('/courses/')[1] || '') : '';
  const knownPage = ['/', '/courses', '/about', '/contact', '/enquiry', '/free-demo', '/admission'].includes(path);
  return <div className="min-h-screen bg-ds-bg text-ds-text"><Header path={path} settings={settings} />{apiNotice ? <ApiNotice message={apiNotice} /> : null}<main>{path === '/' && <HomePage courses={courses} featuredCourses={featuredCourses.length ? featuredCourses : courses.slice(0, 6)} loadingCourses={loadingCourses} settings={settings} />}{path === '/courses' && <CoursesPage courses={courses} loading={loadingCourses} />}{courseSlug ? <CourseDetailPage slug={courseSlug} courses={courses} settings={settings} /> : null}{path === '/about' && <AboutPage settings={settings} />}{path === '/contact' && <ContactPage settings={settings} courses={courses} />}{path === '/enquiry' && <EnquiryPage settings={settings} courses={courses} />}{path === '/free-demo' && <DemoBookingPage settings={settings} courses={courses} />}{path === '/admission' && <AdmissionPage settings={settings} courses={courses} />}{!knownPage && !courseSlug ? <NotFoundPage /> : null}</main><Footer settings={settings} /><ChatWidget settings={settings} /></div>;
}

function Header({ path, settings }) { const [menuOpen, setMenuOpen] = useState(false); useEffect(() => setMenuOpen(false), [path]); return <header className="sticky top-0 z-40 border-b border-ds-border bg-white/95 shadow-sm backdrop-blur"><div className="border-b border-ds-border bg-ds-navy px-4 py-2 text-sm text-white"><div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2"><span className="top-info-item"><MapPin size={15} aria-hidden="true" />{settings.address}</span><span className="top-info-item font-semibold"><Clock3 size={15} aria-hidden="true" />{settings.openingHours}</span></div></div><div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-4 sm:px-6 lg:px-8"><Link href="/" className="flex min-w-0 items-center gap-3" aria-label="DS Computer Institute home"><span className="logo-mark" aria-hidden="true">DS<i /></span><span className="min-w-0"><span className="block text-lg font-black leading-tight text-ds-navy">{settings.instituteName}</span><span className="block text-sm font-medium text-ds-muted">Practical computer education</span></span></Link><nav className="hidden items-center gap-7 md:flex" aria-label="Primary navigation">{navItems.map((item) => <Link key={item.href} href={item.href} className={`text-base font-semibold transition hover:text-ds-blue focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ds-gold ${path === item.href ? 'text-ds-blue' : 'text-ds-muted'}`}>{item.label}</Link>)}<a href={studentPortalUrl} className="inline-flex items-center gap-2 rounded-lg border border-ds-gold bg-white px-3 py-2 text-sm font-black text-ds-navy transition hover:bg-orange-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ds-gold" aria-label="Student Login"><LogIn size={17} aria-hidden="true" />Student Login</a></nav><button type="button" className="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-ds-border bg-white text-ds-navy focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ds-gold md:hidden" aria-label="Toggle navigation menu" aria-expanded={menuOpen} onClick={() => setMenuOpen((value) => !value)}><span className="text-2xl leading-none">{menuOpen ? 'x' : '='}</span></button></div>{menuOpen ? <nav className="border-t border-ds-border bg-white px-4 py-4 md:hidden" aria-label="Mobile navigation"><div className="grid gap-2">{navItems.map((item) => <Link key={item.href} href={item.href} className="mobile-nav-link">{item.label}</Link>)}<a href={studentPortalUrl} className="mobile-nav-link inline-flex min-h-12 items-center gap-2"><LogIn size={18} aria-hidden="true" />Student Login</a></div></nav> : null}</header>; }
function ApiNotice({ message }) { return <div className="border-b border-amber-200 bg-amber-50 px-4 py-3 text-center text-sm font-semibold text-amber-900">{message}</div>; }
function HomePage({ courses, featuredCourses, loadingCourses, settings }) {
  return <>
    <section className="hero-section bg-white"><div className="hero-layout mx-auto grid max-w-7xl gap-10 px-4 py-10 sm:px-6 sm:py-12 lg:grid-cols-[0.46fr_0.54fr] lg:items-center lg:px-8 lg:py-16"><div className="hero-copy"><p className="eyebrow">Practical computer education in Dhupguri</p><h1 className="hero-title">Learn <span>Computer Skills</span>.<br />Build a Stronger Future.</h1><p className="hero-description">From computer basics and accounting to coding, web development and hardware, learn through guided practice at DS Computer Institute.</p><div className="hero-feature-row" aria-label="Course features">{heroFeatures.map((feature) => <span key={feature}><CheckCircle2 size={17} aria-hidden="true" />{feature}</span>)}</div><div className="hero-actions"><div className="hero-action-row"><Link href="/free-demo" className="btn-gold-lg hero-action-main">Book Free Demo</Link><Link href="/courses" className="btn-secondary-lg hero-action-main">Explore Courses</Link></div></div><p className="hero-trust-line"><CheckCircle2 size={16} aria-hidden="true" />No separate admission fee &bull; Installment facility available</p></div><HeroPanel /></div></section>
    <section className="section"><SectionHeading eyebrow="Course discovery" title="Choose the learning area first" text="Each category gives students a simpler way to compare courses before submitting a form." /><CourseCategoryCarousel /></section>
    <section className="section bg-white"><SectionHeading eyebrow="Featured courses" title="Explore Our Featured Courses" text="Explore course options connected to the latest public institute course information." /><CourseGrid courses={featuredCourses} loading={loadingCourses} /></section>
    <WhyChoose settings={settings} />
    <TestimonialsSection />
    <ContactDemoSection courses={courses} />
    <LocationMapSection settings={settings} />
    
  </>;
}
function TestimonialsSection() {
  const trackRef = useRef(null);
  const timerRef = useRef(null);
  const resetTimerRef = useRef(null);
  const virtualIndexRef = useRef(0);
  const [apiTestimonials, setApiTestimonials] = useState([]);
  const [loadingTestimonials, setLoadingTestimonials] = useState(true);
  const [testimonialLoadError, setTestimonialLoadError] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [fullReview, setFullReview] = useState(null);
  const [documentHidden, setDocumentHidden] = useState(false);
  const [reduceMotion, setReduceMotion] = useState(false);
  const fullReviewReturnRef = useRef(null);
  useEffect(() => {
    let active = true;
    getTestimonials()
      .then((records) => {
        if (!active) return;
        setApiTestimonials(Array.isArray(records) ? records : []);
        setTestimonialLoadError(false);
      })
      .catch((error) => {
        if (!active) return;
        setApiTestimonials([]);
        setTestimonialLoadError(true);
        if (import.meta.env.DEV) console.warn('Public testimonials could not be loaded.', error.message);
      })
      .finally(() => {
        if (active) setLoadingTestimonials(false);
      });
    return () => { active = false; };
  }, []);
  const displayedTestimonials =
    apiTestimonials.length > 0
      ? apiTestimonials
      : testimonialRecords.length > 0
      ? testimonialRecords
      : SHOW_TESTIMONIAL_DEMO && !loadingTestimonials && !testimonialLoadError
        ? demoTestimonialRecords
        : [];
  const showDemo = apiTestimonials.length === 0 && testimonialRecords.length === 0 && SHOW_TESTIMONIAL_DEMO && !loadingTestimonials && !testimonialLoadError;
  const canScroll = displayedTestimonials.length > 1;
  const renderedReviews = useMemo(() => canScroll ? [
    ...displayedTestimonials.map((review) => ({ ...review, clonePosition: 'before' })),
    ...displayedTestimonials.map((review) => ({ ...review, clonePosition: 'original' })),
    ...displayedTestimonials.map((review) => ({ ...review, clonePosition: 'after' }))
  ] : displayedTestimonials.map((review) => ({ ...review, clonePosition: 'original' })), [canScroll, displayedTestimonials]);

  function getRealIndex(virtualIndex) {
    if (!displayedTestimonials.length) return 0;
    return ((virtualIndex - displayedTestimonials.length) % displayedTestimonials.length + displayedTestimonials.length) % displayedTestimonials.length;
  }

  function getTargetLeft(index) {
    const track = trackRef.current;
    const card = track?.children?.[index];
    if (!track || !card) return null;
    return card.offsetLeft - track.offsetLeft;
  }

  function resetToVirtualIndex(index) {
    const track = trackRef.current;
    const targetLeft = getTargetLeft(index);
    if (!track || targetLeft === null) return;
    const previousBehavior = track.style.scrollBehavior;
    track.style.scrollBehavior = 'auto';
    track.scrollLeft = targetLeft;
    virtualIndexRef.current = index;
    setActiveIndex(getRealIndex(index));
    window.requestAnimationFrame(() => {
      track.style.scrollBehavior = previousBehavior;
    });
  }

  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setReduceMotion(query.matches);
    update();
    query.addEventListener?.('change', update);
    return () => query.removeEventListener?.('change', update);
  }, []);

  useEffect(() => {
    const update = () => setDocumentHidden(document.hidden);
    update();
    document.addEventListener('visibilitychange', update);
    return () => document.removeEventListener('visibilitychange', update);
  }, []);

  useEffect(() => {
    if (!canScroll) return;
    virtualIndexRef.current = displayedTestimonials.length;
    window.requestAnimationFrame(() => resetToVirtualIndex(displayedTestimonials.length));
  }, [canScroll, displayedTestimonials.length]);

  function scrollToVirtualIndex(index, behavior = reduceMotion ? 'auto' : 'smooth') {
    const track = trackRef.current;
    const targetLeft = getTargetLeft(index);
    if (!track || targetLeft === null) return;
    virtualIndexRef.current = index;
    setActiveIndex(getRealIndex(index));
    track.scrollTo({ left: targetLeft, behavior });
    if (resetTimerRef.current) window.clearTimeout(resetTimerRef.current);
    resetTimerRef.current = window.setTimeout(() => {
      if (index >= displayedTestimonials.length * 2) resetToVirtualIndex(index - displayedTestimonials.length);
      if (index < displayedTestimonials.length) resetToVirtualIndex(index + displayedTestimonials.length);
    }, reduceMotion ? 0 : 560);
  }

  function moveReview(direction) {
    if (!canScroll) return;
    scrollToVirtualIndex(virtualIndexRef.current + direction);
  }

  useEffect(() => {
    if (timerRef.current) window.clearTimeout(timerRef.current);
    if (canScroll && !paused && !documentHidden && !reduceMotion && !fullReview) {
      timerRef.current = window.setTimeout(() => {
        scrollToVirtualIndex(virtualIndexRef.current + 1);
      }, 4700);
    }
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, [activeIndex, canScroll, documentHidden, fullReview, paused, reduceMotion, displayedTestimonials.length]);

  useEffect(() => () => {
    if (resetTimerRef.current) window.clearTimeout(resetTimerRef.current);
  }, []);

  function onKeyDown(event) {
    if (!canScroll) return;
    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      moveReview(-1);
    }
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      moveReview(1);
    }
  }

  function openFullReview(review, event) {
    fullReviewReturnRef.current = event.currentTarget;
    setPaused(true);
    setFullReview(review);
  }

  const closeFullReview = useCallback(function closeFullReview() {
    setFullReview(null);
  }, []);

  return <section className="testimonial-section"><div className="testimonial-inner"><div className="testimonial-header"><div><p className="eyebrow">STUDENT TESTIMONIALS</p><div className="testimonial-title-row"><h2>What Our Students Say</h2>{showDemo ? <span className="testimonial-demo-badge">{TESTIMONIAL_DEMO_BADGE_LABEL}</span> : null}</div><p>Read genuine experiences shared by students of DS Computer Institute.</p></div></div>{loadingTestimonials ? <TestimonialLoadingState /> : displayedTestimonials.length ? <div className="testimonial-carousel" role="region" aria-label="Student testimonial carousel" tabIndex={0} onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)} onFocus={() => setPaused(true)} onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setPaused(false); }} onPointerDown={() => setPaused(true)} onPointerUp={() => setPaused(false)} onPointerCancel={() => setPaused(false)} onKeyDown={onKeyDown}>{canScroll ? <button type="button" className="testimonial-arrow testimonial-arrow--previous" aria-label="Previous testimonial" onClick={() => moveReview(-1)}><ArrowLeft size={20} aria-hidden="true" /></button> : null}<div className="testimonial-track" ref={trackRef}>{renderedReviews.map((review, index) => <TestimonialCard key={`${review.clonePosition}-${review.id}`} review={review} active={getRealIndex(index) === activeIndex} clone={review.clonePosition !== 'original'} onOpenFullReview={openFullReview} />)}</div>{canScroll ? <button type="button" className="testimonial-arrow testimonial-arrow--next" aria-label="Next testimonial" onClick={() => moveReview(1)}><ArrowRight size={20} aria-hidden="true" /></button> : null}</div> : <TestimonialEmptyState />}{fullReview ? <FullReviewDialog review={fullReview} onClose={closeFullReview} returnFocusRef={fullReviewReturnRef} /> : null}</div></section>;
}
function TestimonialLoadingState() { return <div className="testimonial-empty"><span className="testimonial-empty-icon" aria-hidden="true"><MessageSquareQuote size={28} /></span><h3>Loading student reviews</h3><p>Student experiences are being checked.</p></div>; }
function TestimonialEmptyState() { return <div className="testimonial-empty"><span className="testimonial-empty-icon" aria-hidden="true"><MessageSquareQuote size={28} /></span><h3>Student Reviews Coming Soon</h3><p>Genuine student experiences will appear here after they are collected and approved.</p><small>No sample or unverified reviews are displayed.</small></div>; }
function TestimonialCard({ review, active, clone = false, onOpenFullReview }) {
  const rating = Number(review.rating) || 0;
  const nameParts = String(review.studentName || 'Student').split(/\s+/).filter(Boolean);
  const initials = nameParts.slice(0, 2).map((part) => part[0]).join('').toUpperCase() || 'DS';
  return <article className={`testimonial-card ${active ? 'is-active' : ''}`} aria-hidden={clone ? 'true' : undefined}><div className="testimonial-card-top">{review.isDemo ? <span className="testimonial-preview-label">{TESTIMONIAL_CARD_DEMO_LABEL}</span> : null}{rating ? <div className="testimonial-rating" aria-label={`${rating} out of 5 stars`}>{[1, 2, 3, 4, 5].map((value) => <Star key={value} size={18} aria-hidden="true" className={value <= rating ? 'is-filled' : ''} />)}</div> : null}</div><TestimonialReview review={review} clone={clone} onOpenFullReview={onOpenFullReview} /><div className="testimonial-student"><TestimonialAvatar review={review} initials={initials} /><div className="testimonial-student-copy"><h3>{review.studentName}</h3>{review.courseName ? <p>{review.courseName}</p> : null}{review.verified && !review.isDemo ? <small><BadgeCheck size={14} aria-hidden="true" />Verified Student</small> : null}</div></div></article>;
}
function TestimonialReview({ review, clone, onOpenFullReview }) {
  const textRef = useRef(null);
  const [overflows, setOverflows] = useState(false);
  const reviewText = review.reviewText || TESTIMONIAL_PENDING_REVIEW_LABEL;

  useEffect(() => {
    const element = textRef.current;
    if (!element || !review.reviewText) {
      setOverflows(false);
      return undefined;
    }
    const update = () => setOverflows(element.scrollHeight > element.clientHeight + 1);
    update();
    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(update) : null;
    observer?.observe(element);
    window.addEventListener('resize', update);
    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', update);
    };
  }, [review.reviewText]);

  return <div className="testimonial-review-area"><p ref={textRef} className={`testimonial-review ${review.reviewText ? '' : 'is-pending'}`}>{reviewText}</p>{overflows ? <button type="button" className="testimonial-read-more" tabIndex={clone ? -1 : 0} onClick={(event) => onOpenFullReview(review, event)}>Read full review</button> : null}</div>;
}
function FullReviewDialog({ review, onClose, returnFocusRef }) {
  const closeButtonRef = useRef(null);
  const rating = Number(review.rating) || 0;

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeButtonRef.current?.focus();
    const onKeyDown = (event) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', onKeyDown);
      returnFocusRef.current?.focus();
    };
  }, [onClose, returnFocusRef]);

  return <div className="testimonial-dialog-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}><div className="testimonial-dialog" role="dialog" aria-modal="true" aria-labelledby="testimonial-dialog-title"><button type="button" ref={closeButtonRef} className="testimonial-dialog-close" aria-label="Close full review" onClick={onClose}>Close</button><h3 id="testimonial-dialog-title">{review.studentName}</h3>{review.courseName ? <p className="testimonial-dialog-course">{review.courseName}</p> : null}{rating ? <div className="testimonial-rating testimonial-dialog-rating" aria-label={`${rating} out of 5 stars`}>{[1, 2, 3, 4, 5].map((value) => <Star key={value} size={18} aria-hidden="true" className={value <= rating ? 'is-filled' : ''} />)}</div> : null}<p className="testimonial-dialog-review">{review.reviewText}</p></div></div>;
}
function TestimonialAvatar({ review, initials }) { const [failed, setFailed] = useState(false); if (!review.photo || failed) return <span className="testimonial-avatar-fallback" aria-hidden="true">{initials[0] || 'S'}</span>; return <img src={review.photo} alt={`${review.studentName} student photo`} onError={() => setFailed(true)} loading="lazy" />; }
function ContactDemoSection({ courses }) { return <section className="bg-white px-4 py-14 sm:px-6 lg:px-8 lg:py-20"><div className="mx-auto grid max-w-7xl gap-8 lg:grid-cols-[0.85fr_1.15fr] lg:items-start"><div><p className="eyebrow">Guidance form</p><h2 className="mt-3 text-3xl font-black leading-tight text-ds-navy sm:text-4xl">Share your details for course guidance</h2><p className="mt-4 text-lg leading-8 text-ds-muted">Book a free demo class and get guidance about the right course for you.</p></div><FormPanel title="Free Demo Form" text="Share your details and preferred timing. The institute team will contact you for confirmation." courses={courses} fields={['name', 'phone', 'interestedCourse', 'preferredDate', 'preferredTime', 'message']} submitLabel="Book Free Demo" successMessage="Your demo booking request has been submitted." submitFn={submitDemoBooking} campaign="homepage-free-demo" /></div></section>; }
function LocationMapSection({ settings }) { return <section className="section"><div className="grid gap-6 lg:grid-cols-[0.9fr_1.1fr] lg:items-stretch"><div className="rounded-lg border border-ds-border bg-white p-6 shadow-sm"><p className="eyebrow">Location</p><h2 className="mt-3 text-3xl font-black text-ds-navy">Visit DS Computer Institute</h2><div className="mt-6 grid gap-4 text-lg text-ds-muted"><p className="icon-text-row"><MapPin size={20} aria-hidden="true" /><span><strong className="text-ds-navy">Address:</strong> {settings.address}</span></p><p className="icon-text-row"><Clock3 size={20} aria-hidden="true" /><span><strong className="text-ds-navy">Opening hours:</strong> {settings.openingHours}</span></p></div></div><MapVisual /></div></section>; }
function HeroPanel() { return <div className="hero-panel"><HeroCarousel /><CodeTerminal /></div>; }
function HeroCarousel() {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [reduceMotion, setReduceMotion] = useState(false);
  const timerRef = useRef(null);
  const slideCount = heroSlides.length;

  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setReduceMotion(query.matches);
    update();
    query.addEventListener?.('change', update);
    return () => query.removeEventListener?.('change', update);
  }, []);

  useEffect(() => {
    if (timerRef.current) window.clearTimeout(timerRef.current);
    if (!paused && !reduceMotion) {
      timerRef.current = window.setTimeout(() => {
        setIndex((current) => (current + 1) % slideCount);
      }, 5000);
    }
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, [index, paused, reduceMotion, slideCount]);

  function goTo(nextIndex) {
    setIndex((nextIndex + slideCount) % slideCount);
  }

  function onKeyDown(event) {
    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      goTo(index - 1);
    }
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      goTo(index + 1);
    }
  }

  return <div className={`hero-carousel ${reduceMotion ? 'hero-carousel-reduced' : ''}`} role="region" aria-roledescription="carousel" aria-label="Institute photo carousel" tabIndex={0} onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)} onFocus={() => setPaused(true)} onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setPaused(false); }} onKeyDown={onKeyDown}>{heroSlides.map((slide, slideIndex) => <img key={slide.src} className={`hero-carousel-image ${slideIndex === index ? 'is-active' : ''}`} src={slide.src} alt={slide.alt} loading={slideIndex === 0 ? 'eager' : 'lazy'} aria-hidden={slideIndex !== index} />)}<button type="button" className="hero-carousel-button hero-carousel-prev" aria-label="Previous hero image" onClick={() => goTo(index - 1)}>‹</button><button type="button" className="hero-carousel-button hero-carousel-next" aria-label="Next hero image" onClick={() => goTo(index + 1)}>›</button><div className="hero-carousel-dots" aria-label="Hero image selector">{heroSlides.map((slide, slideIndex) => <button key={slide.src} type="button" className={`hero-carousel-dot ${slideIndex === index ? 'is-active' : ''}`} aria-label={`Show hero image ${slideIndex + 1}`} aria-current={slideIndex === index ? 'true' : undefined} onClick={() => goTo(slideIndex)} />)}</div></div>;
}
function WhyChoose() {
  const points = [
    { title: 'Practical Learning', text: 'Learn through guided software practice, assignments and projects.', icon: MonitorCheck },
    { title: 'Course Guidance', text: 'Understand the course level, duration and learning path before admission.', icon: GraduationCap },
    { title: 'Certificate after Completion and Exam', text: 'Certificate is issued after course completion and exam, subject to eligibility.', icon: BadgeCheck },
    { title: 'QR Certificate Verification', text: 'Issued certificates can be verified online using their QR code.', icon: QrCode }
  ];
  return <section className="why-choose-section section"><div className="why-choose-layout"><div className="why-choose-copy"><p className="eyebrow why-choose-eyebrow">WHY CHOOSE DS COMPUTER INSTITUTE</p><h2>Learn by Doing, Grow with Confidence</h2><p className="why-choose-description">Students learn through guided practice, clear course information and transparent certificate rules in a supportive classroom environment.</p><div className="why-benefit-grid">{points.map((point) => <WhyBenefitCard key={point.title} title={point.title} text={point.text} icon={point.icon} />)}</div></div><div className="why-choose-image-wrap"><ImageVisual className="learning-visual" src="/images/classroom-learning.png" alt="Instructor guiding students during a practical computer class" loading="lazy" /></div></div></section>;
}
function WhyBenefitCard({ title, text, icon: Icon }) { return <article className="why-benefit-card"><span className="why-benefit-icon" aria-hidden="true"><Icon size={22} /></span><h3>{title}</h3><p>{text}</p><span className="why-benefit-accent" aria-hidden="true" /></article>; }
function PracticalLearning() { const items = ['Office documents and spreadsheets', 'Coding exercises and mini tools', 'Responsive web pages', 'Accounting practice workflows']; return <section className="bg-white px-4 py-14 sm:px-6 lg:px-8 lg:py-20"><div className="mx-auto grid max-w-7xl gap-10 lg:grid-cols-[1fr_1fr] lg:items-center"><div><p className="eyebrow">Project-based education</p><h2 className="mt-4 text-3xl font-black leading-tight text-ds-navy sm:text-4xl">Learn by doing, then discuss what you built</h2><p className="mt-5 text-lg leading-8 text-ds-muted">Practical assignments help students understand tools, workflows, and problem solving. Project work is matched to the course level without making unverified placement claims.</p></div><div className="rounded-lg border border-ds-border bg-ds-bg p-6"><div className="grid gap-4">{items.map((item) => <div key={item} className="flex items-center gap-4 rounded-lg bg-white p-4 shadow-sm"><span className="h-3 w-3 rounded-full bg-ds-blue" /><span className="text-lg font-bold text-ds-navy">{item}</span></div>)}</div></div></div></section>; }
function AdmissionJourney() { const steps = ['Choose course', 'Book free demo', 'Submit admission request', 'Admin review and confirmation', 'Start class']; return <section className="section"><SectionHeading eyebrow="Admission journey" title="Simple steps from course choice to class start" /><div className="grid gap-4 md:grid-cols-5">{steps.map((step, index) => <article key={step} className="step-card"><span>{index + 1}</span><h3>{step}</h3></article>)}</div></section>; }
function PlaceholderSection({ eyebrow, title, text }) { return <section className="bg-white px-4 py-14 sm:px-6 lg:px-8 lg:py-20"><div className="mx-auto max-w-7xl rounded-lg border border-ds-border bg-ds-sky p-8 text-center"><p className="eyebrow">{eyebrow}</p><h2 className="mt-4 text-3xl font-black text-ds-navy sm:text-4xl">{title}</h2><p className="mx-auto mt-4 max-w-2xl text-lg leading-8 text-ds-muted">{text}</p></div></section>; }
function CourseCategoryCarousel() {
  const scrollerRef = useRef(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [documentHidden, setDocumentHidden] = useState(false);
  const [reduceMotion, setReduceMotion] = useState(false);
  const [timerResetKey, setTimerResetKey] = useState(0);
  const resetTimerRef = useRef(null);
  const scrollIdleTimerRef = useRef(null);
  const virtualIndexRef = useRef(categories.length);
  const clonedCategories = useMemo(() => [
    ...categories.map((category) => ({ ...category, clonePosition: 'before' })),
    ...categories.map((category) => ({ ...category, clonePosition: 'original' })),
    ...categories.map((category) => ({ ...category, clonePosition: 'after' }))
  ], []);

  function getRealIndex(virtualIndex) {
    return ((virtualIndex - categories.length) % categories.length + categories.length) % categories.length;
  }

  function getCardTargetLeft(index) {
    const track = scrollerRef.current;
    const card = track?.children?.[index];
    if (!track || !card) return null;
    return track.scrollLeft + card.getBoundingClientRect().left - track.getBoundingClientRect().left;
  }

  function resetToVirtualIndex(index) {
    const track = scrollerRef.current;
    const targetLeft = getCardTargetLeft(index);
    if (!track || targetLeft === null) return;
    const previousBehavior = track.style.scrollBehavior;
    track.style.scrollBehavior = 'auto';
    track.scrollLeft = targetLeft;
    virtualIndexRef.current = index;
    setActiveIndex(getRealIndex(index));
    window.requestAnimationFrame(() => {
      track.style.scrollBehavior = previousBehavior;
    });
  }

  function scrollToVirtualIndex(nextIndex, behavior = reduceMotion ? 'auto' : 'smooth') {
    const track = scrollerRef.current;
    const targetLeft = getCardTargetLeft(nextIndex);
    if (!track || targetLeft === null) return;
    virtualIndexRef.current = nextIndex;
    track.scrollTo({ left: targetLeft, behavior });
    setActiveIndex(getRealIndex(nextIndex));
    window.clearTimeout(resetTimerRef.current);
    resetTimerRef.current = window.setTimeout(() => resetClonePosition(), reduceMotion ? 0 : 520);
  }

  function scrollToIndex(nextIndex, behavior) {
    scrollToVirtualIndex(categories.length + ((nextIndex % categories.length) + categories.length) % categories.length, behavior);
  }

  function moveBy(offset, manual = false) {
    if (manual) setTimerResetKey((value) => value + 1);
    scrollToVirtualIndex(virtualIndexRef.current + offset);
  }

  function resetClonePosition() {
    const virtualIndex = virtualIndexRef.current;
    if (virtualIndex >= categories.length * 2) {
      resetToVirtualIndex(categories.length + getRealIndex(virtualIndex));
      return;
    }
    if (virtualIndex < categories.length) {
      resetToVirtualIndex(categories.length + getRealIndex(virtualIndex));
    }
  }

  function updateActiveFromScroll() {
    const scroller = scrollerRef.current;
    if (!scroller) return;
    const scrollerLeft = scroller.getBoundingClientRect().left;
    let closestIndex = 0;
    let closestDistance = Number.POSITIVE_INFINITY;
    Array.from(scroller.children).forEach((card, index) => {
      const distance = Math.abs(card.getBoundingClientRect().left - scrollerLeft);
      if (distance < closestDistance) {
        closestDistance = distance;
        closestIndex = index;
      }
    });
    virtualIndexRef.current = closestIndex;
    setActiveIndex(getRealIndex(closestIndex));
    window.clearTimeout(scrollIdleTimerRef.current);
    scrollIdleTimerRef.current = window.setTimeout(resetClonePosition, 140);
  }

  function onKeyDown(event) {
    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      moveBy(-1, true);
    }
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      moveBy(1, true);
    }
  }

  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setReduceMotion(query.matches);
    update();
    query.addEventListener?.('change', update);
    return () => query.removeEventListener?.('change', update);
  }, []);

  useEffect(() => {
    const onVisibilityChange = () => setDocumentHidden(document.hidden);
    onVisibilityChange();
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => document.removeEventListener('visibilitychange', onVisibilityChange);
  }, []);

  useEffect(() => {
    scrollToIndex(0, 'auto');
    return () => {
      window.clearTimeout(resetTimerRef.current);
      window.clearTimeout(scrollIdleTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (paused || documentHidden || reduceMotion) return undefined;
    const timer = window.setInterval(() => {
      moveBy(1);
    }, 4500);
    return () => window.clearInterval(timer);
  }, [paused, documentHidden, reduceMotion, activeIndex, timerResetKey]);

  return <div className="course-category-carousel" onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)} onFocus={() => setPaused(true)} onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setPaused(false); }}><button type="button" className="course-category-arrow course-category-arrow--previous" aria-label="Previous course category" onClick={() => moveBy(-1, true)}>‹</button><div className="course-category-track" ref={scrollerRef} role="list" aria-label="Course categories" tabIndex={0} onScroll={updateActiveFromScroll} onKeyDown={onKeyDown}>{clonedCategories.map((category) => <CategoryCard key={`${category.clonePosition}-${category.title}`} {...category} ariaHidden={category.clonePosition !== 'original'} tabIndex={category.clonePosition === 'original' ? 0 : -1} />)}</div><button type="button" className="course-category-arrow course-category-arrow--next" aria-label="Next course category" onClick={() => moveBy(1, true)}>›</button></div>;
}
function CategoryCard({ title, text, image, alt, ariaHidden = false, tabIndex }) { return <article className="category-card" role="listitem" aria-hidden={ariaHidden} tabIndex={tabIndex}><img className="category-card-image" src={image} alt={ariaHidden ? '' : alt} loading="lazy" /><div className="category-card-body"><h3>{title}</h3><p>{text}</p></div></article>; }
function VisualPlaceholder({ className = '', variant = 'default', label, text }) { return <div className={`visual-placeholder visual-${variant} ${className}`} role="img" aria-label={label}><div className="visual-grid" /><div className="visual-content"><span className="visual-badge">DS</span><p>{text}</p></div></div>; }
function ImageVisual({ className = '', src, alt, loading = 'lazy' }) { return <div className={`image-visual ${className}`}><img className="image-visual-image" src={src} alt={alt} loading={loading} /></div>; }
function MapVisual() { return <div className="location-map"><iframe src="https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3568.0438134884084!2d89.0081098!3d26.582969300000002!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x39e39b08c7c40d27%3A0x5cceb34f2a2a9d15!2sDS%20COMPUTER%20INSTITUTE%20Dhupguri!5e0!3m2!1sen!2sin!4v1784355726299!5m2!1sen!2sin" title="DS Computer Institute Dhupguri Location" width="100%" height="100%" style={{ border: 0 }} allowFullScreen loading="lazy" referrerPolicy="strict-origin-when-cross-origin" /></div>; }
function CoursesPage({ courses, loading }) {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All Courses');
  const categories = useMemo(() => ['All Courses', ...Array.from(new Set(courses.map((course) => course.category).filter(Boolean))).sort((a, b) => a.localeCompare(b))], [courses]);
  const filteredCourses = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();
    return courses.filter((course) => {
      const matchesCategory = selectedCategory === 'All Courses' || course.category === selectedCategory;
      const searchable = [course.title, course.category, course.shortDescription, course.description, course.duration, course.mode].filter(Boolean).join(' ').toLowerCase();
      return matchesCategory && (!query || searchable.includes(query));
    });
  }, [courses, searchTerm, selectedCategory]);
  const hasFilters = Boolean(searchTerm.trim()) || selectedCategory !== 'All Courses';
  function clearFilters() { setSearchTerm(''); setSelectedCategory('All Courses'); }
  return <PageShell eyebrow="Courses" title="Explore practical courses" text="Compare course details, choose a course, and submit an enquiry when you are ready."><CourseListingFilters searchTerm={searchTerm} selectedCategory={selectedCategory} categories={categories} disabled={loading || !courses.length} onSearchChange={setSearchTerm} onCategoryChange={setSelectedCategory} onClear={clearFilters} showClear={hasFilters} /><CourseGrid courses={filteredCourses} loading={loading} emptyMessage={hasFilters ? 'No courses match your current search or category filter. Try clearing the filters or searching another course.' : undefined} /></PageShell>;
}
function CourseListingFilters({ searchTerm, selectedCategory, categories, disabled, onSearchChange, onCategoryChange, onClear, showClear }) { return <div className="course-listing-filters" aria-label="Course listing filters"><label className="course-search-label" htmlFor="course-listing-search">Search courses</label><input id="course-listing-search" className="course-search-input" type="search" value={searchTerm} disabled={disabled} placeholder="Search by course name, category or mode" onChange={(event) => onSearchChange(event.target.value)} /><div className="course-category-filter-row" aria-label="Filter courses by category">{categories.map((category) => <button key={category} type="button" className={`course-category-filter ${selectedCategory === category ? 'is-active' : ''}`} disabled={disabled} aria-pressed={selectedCategory === category} onClick={() => onCategoryChange(category)}>{category}</button>)}{showClear ? <button type="button" className="course-filter-clear" onClick={onClear}>Clear filters</button> : null}</div></div>; }
function CourseGrid({ courses, loading, emptyMessage = 'Courses will be updated soon. Please contact the institute for current course details.' }) { if (loading) return <div className="status-card">Loading current courses...</div>; if (!courses.length) return <div className="status-card">{emptyMessage}</div>; return <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">{courses.map((course) => <CourseCard key={course.id || course.slug || course.title} course={course} />)}</div>; }
function CourseCard({ course }) {
  const slug = course.slug || course.id;
  const theme = getCourseTheme(course);
  return <article className={`course-card course-theme-${theme}`}><div className="course-card-theme" aria-hidden="true" /><div className="course-card-content"><div className="course-card-header"><div className="course-card-badges"><span className="course-chip">{course.category}</span><span className="course-mode">{course.mode}</span></div><h3>{course.title}</h3></div><p className="course-description">{course.shortDescription}</p><dl className="course-meta"><div><span className="course-meta-icon" aria-hidden="true"><Clock3 size={18} /></span><dt>Duration</dt><dd>{course.duration}</dd></div><div><span className="course-meta-icon" aria-hidden="true"><IndianRupee size={18} /></span><dt>Fee</dt><dd>{formatFee(course.fee)}</dd></div><div><span className="course-meta-icon" aria-hidden="true"><BadgeCheck size={18} /></span><dt>Certificate</dt><dd>{course.certificate ? 'Yes' : 'Ask institute'}</dd></div></dl><div className="course-actions"><Link href={`/courses/${encodeURIComponent(slug)}`} className="btn-secondary course-action">View Details<ArrowRight size={18} aria-hidden="true" /></Link><Link href="/enquiry" className="btn-primary course-action course-action-primary">Enquire Now<MessageCircle size={18} aria-hidden="true" /></Link></div></div></article>;
}
function CourseDetailPage({ slug, courses }) { const initialCourse = courses.find((course) => course.slug === slug || String(course.id) === slug); const [course, setCourse] = useState(initialCourse || null); const [loading, setLoading] = useState(!initialCourse); const [error, setError] = useState(''); useEffect(() => { let active = true; const localCourse = courses.find((item) => item.slug === slug || String(item.id) === slug); if (localCourse) { setCourse(localCourse); setLoading(false); setError(''); return () => { active = false; }; } setLoading(true); getCourse(slug).then((value) => { if (active) { setCourse(normalizeCourse(value)); setError(''); } }).catch((err) => { if (active) setError(err.message || 'Course details are not available right now.'); }).finally(() => { if (active) setLoading(false); }); return () => { active = false; }; }, [slug, courses]); if (loading) return <PageShell title="Loading course..." text="Please wait while we load course details." />; if (error || !course) return <NotFoundPage message={error || 'Course details are not available right now.'} />; return <PageShell eyebrow={course.category} title={course.title} text={course.shortDescription}><div className="grid gap-6 lg:grid-cols-[1fr_0.38fr]"><article className="rounded-lg border border-ds-border bg-white p-6 shadow-sm"><dl className="grid gap-4 sm:grid-cols-3"><Info label="Duration" value={course.duration} /><Info label="Fee" value={formatFee(course.fee)} /><Info label="Mode" value={course.mode} /></dl><div className="mt-8"><h2 className="text-2xl font-black text-ds-navy">Course overview</h2><p className="mt-4 text-lg leading-8 text-ds-muted">{course.description || course.shortDescription || 'Detailed course information will be updated soon.'}</p></div><DetailList title="Highlights" items={course.highlights} fallback={['Practical learning', 'Guided practice', 'Course completion support']} /><DetailList title="Syllabus" items={course.syllabus} fallback={['Core concepts', 'Practical exercises', 'Revision and assessment']} /></article><aside className="rounded-lg border border-ds-border bg-ds-sky p-6 shadow-sm"><h2 className="text-2xl font-black text-ds-navy">Course notes</h2><p className="mt-3 leading-7 text-ds-muted">Current duration, fee, mode, and certificate details are shown from institute course information. Availability can be confirmed through the enquiry form.</p></aside></div></PageShell>; }
function AboutPage() {
  const learnerCards = [
    { title: 'School Students', text: 'Build computer fundamentals and practical digital skills through guided learning.', icon: GraduationCap },
    { title: 'College Students', text: 'Strengthen computer application, accounting, programming and professional skills.', icon: MonitorCheck },
    { title: 'Beginners and Adult Learners', text: 'Start from an appropriate course level with clear explanations and classroom support.', icon: UserRound }
  ];
  const learningCards = [
    { title: 'Guided Practice', text: 'Learn through software practice, assignments and classroom guidance.', icon: HandHelping },
    { title: 'Beginner-Friendly Teaching', text: 'Concepts are explained step by step according to the selected course level.', icon: BookOpen },
    { title: 'Clear Course Guidance', text: 'Understand the duration, fee, learning path and eligibility before admission.', icon: CheckCircle2 },
    { title: 'Practical Application', text: 'Suitable courses include exercises, projects and real software practice.', icon: MonitorCheck }
  ];
  const policies = [
    'Free demo class available',
    'No separate admission fee',
    'Installment facility available',
    'Minimum advance: 40%',
    '80% attendance required for certificate eligibility',
    'Certificate after course completion and exam',
    'No certificate if the course is incomplete',
    'No refund policy',
    'Admission requests available online or offline'
  ];

  return <><section className="about-hero"><div className="about-hero-layout"><div className="about-hero-copy"><p className="eyebrow">ABOUT DS COMPUTER INSTITUTE</p><h1>Practical Skills, Clear Guidance,<br />and Supportive Learning</h1><p>DS Computer Institute helps students build useful computer skills through guided classroom practice, beginner-friendly teaching and clearly explained course paths.</p><div className="about-actions"><Link href="/courses" className="btn-primary-lg">Explore Courses</Link><Link href="/free-demo" className="btn-secondary-lg">Book Free Demo</Link></div></div><ImageVisual className="about-hero-image" src="/images/classroom-learning.png" alt="Students learning computers with classroom guidance at DS Computer Institute" loading="eager" /></div></section><section className="about-section bg-white"><div className="about-intro"><span className="about-intro-icon" aria-hidden="true"><BookOpen size={24} /></span><div><p className="eyebrow">OUR INSTITUTE</p><h2>Computer education designed for practical learning</h2><p>Located at Thana Road, Dhupguri, DS Computer Institute offers computer application, accounting, programming, web development and hardware-related courses.</p><p>Students receive course guidance before admission so they can understand the duration, fee, learning level and certificate requirements before choosing a course.</p></div></div></section><section className="about-section about-soft-section"><div className="about-heading-block"><p className="eyebrow">LEARNING FOR EVERY STAGE</p><h2>Start from the level that is right for you</h2><p>Course guidance helps learners choose a suitable starting point based on their current experience and learning goals.</p></div><div className="about-card-grid about-card-grid-three">{learnerCards.map((card) => <AboutInfoCard key={card.title} {...card} />)}</div></section><section className="about-section bg-white"><div className="about-heading-block"><p className="eyebrow">OUR LEARNING APPROACH</p><h2>Clear explanations supported by practical work</h2></div><div className="about-card-grid about-card-grid-four">{learningCards.map((card) => <AboutInfoCard key={card.title} {...card} />)}</div></section><section className="about-section about-soft-section"><div className="about-policy-panel"><div className="about-heading-block"><p className="eyebrow">CLEAR COURSE INFORMATION</p><h2>Important details before admission</h2><p>Students and guardians can review the main admission, payment, attendance and certificate rules before submitting a request.</p></div><ul className="about-policy-list">{policies.map((policy) => <li key={policy}><CheckCircle2 size={18} aria-hidden="true" />{policy}</li>)}</ul></div></section><section className="about-section bg-white"><div className="about-final-cta"><h2>Not sure which course is right for you?</h2><p>Explore the available courses or book a free demo class for course guidance.</p><div className="about-actions about-actions-center"><Link href="/courses" className="btn-primary-lg">Explore Courses</Link><Link href="/free-demo" className="btn-secondary-lg">Book Free Demo</Link></div></div></section></>;
}

function AboutInfoCard({ title, text, icon: Icon }) { return <article className="about-info-card"><span className="about-info-icon" aria-hidden="true"><Icon size={22} /></span><h3>{title}</h3><p>{text}</p></article>; }
function ContactPage({ courses }) { return <><section className="contact-page-hero"><div className="contact-page-hero-inner"><div className="contact-page-hero-copy"><p className="eyebrow">CONTACT DS COMPUTER INSTITUTE</p><h1>Let&apos;s discuss the right course for you</h1><p>Contact the institute for course guidance, free demo booking, admission information and certificate-related queries.</p></div><ContactHeroHelpPanel /></div></section><section className="contact-page-main"><div className="contact-page-main-grid"><div className="contact-page-info"><p className="eyebrow">Contact details</p><h2>Visit or contact the institute</h2><p>Choose the most convenient way to contact DS Computer Institute.</p><div className="contact-page-card-grid"><ContactInfoCard label="Call Us" value="7679004777" href="tel:7679004777" icon={Phone} /><ContactInfoCard label="WhatsApp" value="8327587395" href="https://wa.me/918327587395?text=I%20want%20to%20know%20about%20DS%20Computer%20Institute%20courses." icon={MessageCircle} external /><ContactInfoCard label="Email Us" value="dscidqg@gmail.com" href="mailto:dscidqg@gmail.com" icon={Mail} /><ContactInfoCard label="Visit the Institute" value="Thana Road, Dhupguri, West Bengal" icon={MapPin} /></div></div><div className="contact-page-form-wrap"><FormPanel title="Send a quick enquiry" text="Share your details and the institute team will contact you with suitable course information." courses={courses} fields={['name', 'phone', 'email', 'interestedCourse', 'message']} submitLabel="Send Enquiry" successMessage="Your enquiry has been submitted." submitFn={submitEnquiry} campaign="contact-page-enquiry" errorMessage="Unable to submit your enquiry right now. Please try again." /></div></div></section><ContactLocationSection /></>; }

function ContactHeroHelpPanel() {
  const items = [
    { title: 'Course Guidance', text: 'Understand course options, duration, fees and suitable starting levels.', icon: BookOpen },
    { title: 'Free Demo Booking', text: 'Submit your preferred details and request a free demo class.', icon: CalendarDays },
    { title: 'Admission & Certificate Queries', text: 'Ask about admission steps, attendance and certificate requirements.', icon: BadgeCheck },
  ];
  return <aside className="contact-hero-panel" aria-labelledby="contact-hero-panel-title"><p className="contact-hero-panel-eyebrow">HOW CAN WE HELP?</p><h2 id="contact-hero-panel-title">Get the information you need</h2><div className="contact-hero-panel-list">{items.map(({ title, text, icon: Icon }) => <div className="contact-hero-panel-row" key={title}><span className="contact-hero-panel-icon" aria-hidden="true"><Icon size={21} /></span><span><strong>{title}</strong><small>{text}</small></span></div>)}</div></aside>;
}
function ContactInfoCard({ label, value, href, external = false, icon: Icon }) { const content = <><span className="contact-page-card-icon" aria-hidden="true"><Icon size={21} /></span><span className="contact-page-card-label">{label}</span><span className="contact-page-card-value">{value}</span></>; if (!href) return <article className="contact-page-card">{content}</article>; return <a href={href} className="contact-page-card contact-page-card-link" target={external ? '_blank' : undefined} rel={external ? 'noopener noreferrer' : undefined} aria-label={`${label}: ${value}`}>{content}</a>; }
function ContactLocationSection() { return <section className="contact-page-location-section"><div className="contact-page-location-grid"><div className="contact-page-map"><iframe src="https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3568.0438134884084!2d89.0081098!3d26.582969300000002!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x39e39b08c7c40d27%3A0x5cceb34f2a2a9d15!2sDS%20COMPUTER%20INSTITUTE%20Dhupguri!5e0!3m2!1sen!2sin!4v1784355726299!5m2!1sen!2sin" title="DS Computer Institute Dhupguri location" width="100%" height="100%" style={{ border: 0 }} allowFullScreen loading="lazy" referrerPolicy="strict-origin-when-cross-origin" /></div><aside className="contact-page-location-panel"><p className="eyebrow">Location</p><h2>Visit DS Computer Institute</h2><div className="contact-page-location-list"><p><MapPin size={20} aria-hidden="true" /><span><strong>Address</strong>Thana Road, Dhupguri, West Bengal</span></p><p><Clock3 size={20} aria-hidden="true" /><span><strong>Opening hours</strong>Monday–Saturday<br />9:00 AM–7:00 PM</span></p></div></aside></div></section>; }
function EnquiryPage({ settings, courses }) { return <FormPage eyebrow="Quick Enquiry" title="Ask about a course" text="Submit your question with a phone number so the institute can follow up." settings={settings} courses={courses} fields={['name', 'phone', 'email', 'interestedCourse', 'message']} submitLabel="Send Enquiry" successMessage="Your enquiry has been submitted." submitFn={submitEnquiry} campaign="quick-enquiry" />; }
function DemoBookingPage({ settings, courses }) { return <FormPage eyebrow="Demo Booking" title="Book a free demo class" text="Choose a course and preferred timing. The institute team will confirm availability." settings={settings} courses={courses} fields={['name', 'phone', 'interestedCourse', 'preferredDate', 'preferredTime', 'message']} submitLabel="Book Demo Class" successMessage="Your demo booking request has been submitted." submitFn={submitDemoBooking} campaign="free-demo" />; }
function AdmissionPage({ settings, courses }) { return <FormPage eyebrow="Online Admission" title="Submit admission request" text="This creates a pending request for admin review and confirmation." settings={settings} courses={courses} fields={['name', 'phone', 'guardianName', 'whatsapp', 'email', 'address', 'interestedCourse', 'message']} submitLabel="Submit Admission Request" successMessage="Your admission request has been submitted." submitFn={submitAdmission} campaign="online-admission" />; }
function FormPage({ eyebrow, title, text, settings, courses, fields, submitLabel, successMessage, submitFn, campaign }) { return <PageShell eyebrow={eyebrow} title={title} text={text}><div className="grid gap-8 lg:grid-cols-[1fr_0.38fr]"><FormPanel title={title} text={text} courses={courses} fields={fields} submitLabel={submitLabel} successMessage={successMessage} submitFn={submitFn} campaign={campaign} /><aside className="rounded-lg border border-ds-border bg-white p-6 shadow-sm"><h2 className="text-2xl font-black text-ds-navy">Institute information</h2><p className="mt-3 leading-7 text-ds-muted">{settings.address}</p><p className="mt-3 leading-7 text-ds-muted">{settings.openingHours}</p></aside></div></PageShell>; }
function FormPanel({ title, text, courses, fields, submitLabel, successMessage, submitFn, campaign, errorMessage }) { const initialState = useMemo(() => Object.fromEntries(fields.map((field) => [field, ''])), [fields]); const [form, setForm] = useState(initialState); const [errors, setErrors] = useState({}); const [submitting, setSubmitting] = useState(false); const [honeypot, setHoneypot] = useState(''); const [startedAt] = useState(() => Date.now()); const [status, setStatus] = useState({ type: '', message: '' }); function update(field, value) { setForm((current) => ({ ...current, [field]: value })); setErrors((current) => ({ ...current, [field]: '' })); } function validate() { const nextErrors = {}; fields.filter((field) => isRequired(field, fields)).forEach((field) => { if (!String(form[field] || '').trim()) nextErrors[field] = `${fieldLabels[field]} is required.`; }); if (fields.includes('phone') && phoneDigits(form.phone).length < 10) nextErrors.phone = 'Phone must contain at least 10 digits.'; if (form.whatsapp && phoneDigits(form.whatsapp).length < 10) nextErrors.whatsapp = 'WhatsApp must contain at least 10 digits.'; setErrors(nextErrors); return Object.keys(nextErrors).length === 0; } async function onSubmit(event) { event.preventDefault(); setStatus({ type: '', message: '' }); if (!validate()) return; setSubmitting(true); try { await submitFn({ ...form, website: honeypot, elapsedMs: Date.now() - startedAt, pageUrl: window.location.href, campaign }); setStatus({ type: 'success', message: successMessage }); setForm(initialState); setErrors({}); } catch (error) { setStatus({ type: 'error', message: errorMessage || error.message || 'Unable to submit right now. Please try again.' }); } finally { setSubmitting(false); } } return <form className="rounded-lg border border-ds-border bg-white p-6 shadow-sm sm:p-8" onSubmit={onSubmit} noValidate><h2 className="form-title"><MessageCircle size={22} aria-hidden="true" />{title}</h2>{text ? <p className="mt-2 leading-7 text-ds-muted">{text}</p> : null}<div className="mt-6 grid gap-5 sm:grid-cols-2">{fields.map((field) => <FormField key={field} field={field} value={form[field]} courses={courses} required={isRequired(field, fields)} error={errors[field]} onChange={update} />)}</div><input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" value={honeypot} onChange={(event) => setHoneypot(event.target.value)} style={{ position: 'absolute', left: '-10000px', width: 1, height: 1, opacity: 0 }} />{status.message ? <div className={`mt-5 rounded-lg px-4 py-3 text-base font-semibold ${status.type === 'success' ? 'bg-emerald-50 text-emerald-800' : 'bg-red-50 text-red-800'}`} role="status">{status.message}</div> : null}<button type="submit" className="btn-primary-lg mt-6 w-full disabled:cursor-not-allowed disabled:opacity-60" disabled={submitting}>{submitting ? 'Submitting...' : submitLabel}</button></form>; }
function isRequired(field, fields) { if (['name', 'phone'].includes(field)) return true; if (field === 'preferredDate' || field === 'preferredTime') return fields.includes('preferredDate'); if (field === 'interestedCourse') return fields.includes('interestedCourse') && !fields.includes('email'); if (field === 'address') return fields.includes('guardianName'); return false; }
function FormField({ field, value, courses, required, error, onChange }) { const id = `field-${field}`; const fullWidth = ['message', 'address'].includes(field); const className = fullWidth ? 'sm:col-span-2' : ''; const Icon = fieldIcon(field); const autocomplete = field === 'name' ? 'name' : field === 'phone' ? 'tel' : undefined; const label = <label htmlFor={id} className="form-label">{Icon ? <Icon size={17} aria-hidden="true" /> : null}{fieldLabels[field]} {required ? <span aria-label="required">*</span> : null}</label>; if (field === 'interestedCourse') return <div className={className}>{label}<select id={id} name={field} className="form-input" value={value} required={required} onChange={(event) => onChange(field, event.target.value)} aria-invalid={Boolean(error)}><option value="">Select course</option>{courses.map((course) => <option key={course.id || course.slug || course.title} value={course.title}>{course.title}</option>)}{!courses.length ? <option value="Course guidance">Course guidance</option> : null}</select><FieldError error={error} /></div>; if (field === 'message' || field === 'address') return <div className={className}>{label}<textarea id={id} name={field} className="form-input min-h-32" value={value} required={required} maxLength={1000} onChange={(event) => onChange(field, event.target.value)} aria-invalid={Boolean(error)} /><FieldError error={error} /></div>; const type = field === 'preferredDate' ? 'date' : field === 'email' ? 'email' : field.includes('phone') || field === 'whatsapp' ? 'tel' : 'text'; return <div className={className}>{label}<input id={id} name={field} className="form-input" type={type} value={value} required={required} minLength={field === 'phone' || field === 'whatsapp' ? 10 : undefined} autoComplete={autocomplete} onChange={(event) => onChange(field, event.target.value)} aria-invalid={Boolean(error)} /><FieldError error={error} /></div>; }
function FieldError({ error }) { return error ? <p className="mt-2 text-sm font-semibold text-red-700">{error}</p> : null; }
function PageShell({ eyebrow, title, text, children }) { return <section className="section"><div className="mb-10 max-w-3xl">{eyebrow ? <p className="eyebrow">{eyebrow}</p> : null}<h1 className="mt-3 text-4xl font-black leading-tight text-ds-navy sm:text-5xl">{title}</h1>{text ? <p className="mt-5 text-lg leading-8 text-ds-muted">{text}</p> : null}</div>{children}</section>; }
function SectionHeading({ eyebrow, title, text }) { return <div className="mb-10 max-w-3xl"><p className="eyebrow">{eyebrow}</p><h2 className="mt-3 text-3xl font-black leading-tight text-ds-navy sm:text-4xl">{title}</h2>{text ? <p className="mt-4 text-lg leading-8 text-ds-muted">{text}</p> : null}</div>; }
function FeatureCard({ title, text, icon }) { const Icon = icon || featureIcon(title); return <article className="feature-card"><span className="feature-icon" aria-hidden="true"><Icon size={22} /></span><h3>{title}</h3><p>{text}</p></article>; }
function Info({ label, value }) { return <div className="rounded-lg bg-ds-sky p-4"><dt className="text-sm font-black uppercase text-ds-blue">{label}</dt><dd className="mt-1 text-lg font-black text-ds-navy">{value}</dd></div>; }
function DetailList({ title, items, fallback }) { const values = items.length ? items : fallback; return <div className="mt-8"><h2 className="text-2xl font-black text-ds-navy">{title}</h2><ul className="mt-4 grid gap-3">{values.map((item) => <li key={item} className="flex gap-3 rounded-lg border border-ds-border bg-ds-bg p-4 text-ds-muted"><span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-ds-blue" /><span>{item}</span></li>)}</ul></div>; }
function Footer({ settings }) { return <footer className="border-t border-ds-border bg-white px-4 pb-24 pt-12 sm:px-6 sm:pb-12 lg:px-8"><div className="mx-auto grid max-w-7xl gap-8 md:grid-cols-[1.2fr_0.8fr_1fr]"><div><p className="text-2xl font-black text-ds-navy">{settings.instituteName}</p><p className="mt-3 max-w-md leading-7 text-ds-muted">Practical computer, coding, accounting and professional courses for students and guardians.</p></div><div><p className="font-black text-ds-navy">Explore</p><div className="mt-4 grid gap-2 text-ds-muted"><Link href="/courses">Courses</Link><Link href="/free-demo">Free Demo</Link><Link href="/admission">Admission</Link><Link href="/contact">Contact</Link><a href={studentPortalUrl}>Student Login</a></div></div><div><p className="font-black text-ds-navy">Contact</p><div className="footer-contact mt-4 grid gap-2 text-ds-muted"><a href={phoneHref(settings)}><Phone size={17} aria-hidden="true" />{settings.phone}</a><a href={whatsappHref(settings)} target="_blank" rel="noreferrer"><MessageCircle size={17} aria-hidden="true" />WhatsApp: {settings.whatsapp}</a><a href={emailHref(settings)}><Mail size={17} aria-hidden="true" />{settings.email}</a><p><MapPin size={17} aria-hidden="true" />{settings.address}</p></div></div></div></footer>; }
function NotFoundPage({ message = 'The page you requested was not found.' }) { return <PageShell title="Page not found" text={message}><Link href="/" className="btn-primary-lg">Go Home</Link></PageShell>; }








