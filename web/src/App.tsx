import {
  ArrowRight,
  ArrowLeft,
  BarChart3,
  Bell,
  Check,
  CheckCircle2,
  ChevronDown,
  ClipboardCheck,
  ClipboardList,
  Eye,
  EyeOff,
  Factory,
  Leaf,
  Linkedin,
  LayoutDashboard,
  LockKeyhole,
  LogOut,
  Monitor,
  Mail,
  MapPin,
  Menu,
  PackageCheck,
  Pencil,
  Save,
  Settings,
  ShieldCheck,
  Sprout,
  Truck,
  UserRound,
  Users,
  X,
  Youtube,
} from "lucide-react";
import { FormEvent, useState } from "react";

const features = [
  {
    icon: Leaf,
    title: "Traceability",
    text: "Track agrochemical usage from farm to factory.",
  },
  {
    icon: ShieldCheck,
    title: "Compliance",
    text: "Stay within safe limits and waiting periods.",
  },
  {
    icon: BarChart3,
    title: "Better Decisions",
    text: "Access accurate data and reports.",
  },
  {
    icon: Sprout,
    title: "Sustainable Tea",
    text: "Healthier crops, better quality, brighter future.",
  },
];

const testimonials = [
  {
    image: "/person-1.jpg",
    initials: "NP",
    name: "Nimal Perera",
    role: "Factory Manager",
    quote: "PureTeaAgro makes our factory records simple and organized. It saves a lot of time and effort.",
  },
  {
    image: "/person-2.jpg",
    initials: "SF",
    name: "Sujani Fernando",
    role: "Assistant Manager",
    quote: "The traceability system gives us confidence in our tea quality and compliance.",
  },
  {
    image: "/person-3.jpg",
    initials: "KJ",
    name: "Kasun Jayasinghe",
    role: "Estate Manager",
    quote: "It’s easy to use and really helps us manage our estates better.",
  },
];

function App() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [screen, setScreen] = useState<"home" | "registration" | "success" | "login" | "dashboard">("home");
  const [registeredProfile, setRegisteredProfile] = useState<ProfileSettings | null>(null);
  const [registrationStep, setRegistrationStep] = useState(1);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [passwordError, setPasswordError] = useState("");
  const [loginError, setLoginError] = useState("");
  const [loginIdentifier, setLoginIdentifier] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [registrationData, setRegistrationData] = useState({
    fullName: "",
    nicNumber: "",
    mobileNumber: "",
    email: "",
    address: "",
    factoryName: "",
    factoryAddress: "",
    district: "",
    factoryType: "",
    organization: "",
    password: "",
    confirmPassword: "",
  });

  function updateRegistrationField(field: keyof typeof registrationData, value: string) {
    setRegistrationData((current) => ({ ...current, [field]: value }));
  }

  function handleSignup(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    if (formData.get("category") === "factory-manager") {
      setRegistrationData((current) => ({
        ...current,
        fullName: String(formData.get("name") || ""),
        email: String(formData.get("email") || ""),
      }));
      setRegistrationStep(1);
      setScreen("registration");
    }
  }

  function handleRegistrationNext(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (registrationStep === 3 && registrationData.password !== registrationData.confirmPassword) {
      setPasswordError("Passwords do not match.");
      return;
    }
    setPasswordError("");
    if (registrationStep < 4) {
      setRegistrationStep((step) => step + 1);
    } else {
      setRegisteredProfile({
        name: registrationData.fullName,
        email: registrationData.email,
        contact: registrationData.mobileNumber,
        factory: registrationData.factoryName,
        nicNumber: registrationData.nicNumber,
        address: registrationData.address,
        employeeId: `FM-${registrationData.nicNumber.slice(-4) || "0001"}`,
        password: registrationData.password,
      });
      setScreen("success");
    }
  }

  function handleRegistrationBack() {
    if (registrationStep === 1) {
      setScreen("home");
    } else {
      setRegistrationStep((step) => step - 1);
    }
  }

  if (screen === "dashboard") {
    return registeredProfile ? <Dashboard profile={registeredProfile} onProfileUpdated={setRegisteredProfile} onLogout={() => setScreen("home")} /> : <LoginRequired onLogin={() => setScreen("login")} />;
  }

  return (
    <div className="site-shell">
      <header className="navbar">
        <a className="brand" href="#home" aria-label="PureTeaAgro home">
          <img src="/logo.png" alt="PureTeaAgro" />
          <span>pureTeaAgro</span>
        </a>
        <button className="menu-button" onClick={() => setMenuOpen(!menuOpen)} aria-label="Toggle menu">
          {menuOpen ? <X size={22} /> : <Menu size={22} />}
        </button>
        <nav className={menuOpen ? "nav-links open" : "nav-links"}>
          <a className="active" href="#home" onClick={() => setMenuOpen(false)}>Home</a>
          <a href="#about" onClick={() => setMenuOpen(false)}>About</a>
          <a href="#features" onClick={() => setMenuOpen(false)}>Features</a>
          <a href="#contact" onClick={() => setMenuOpen(false)}>Contact</a>
          <a className="login-button" href="#login" onClick={(event) => { event.preventDefault(); setMenuOpen(false); setScreen("login"); }}>
            <UserRound size={15} /> Login
          </a>
        </nav>
      </header>

      <main>
        <section className="hero" id="home">
          <div className="hero-overlay" />
          <div className="hero-content page-width">
            <p className="eyebrow">TEA INDUSTRY, REIMAGINED</p>
            <h1>Safer Tea.<br /><span>A Healthier Tomorrow.</span></h1>
            <p className="hero-copy">
              PureTeaAgro helps you track agrochemical usage,<br className="desktop-only" />
              ensure traceability and manage your tea production<br className="desktop-only" /> — all in one system.
            </p>
            <a className="primary-button" href="#contact">Get Started <ArrowRight size={18} /></a>
            <div className="location"><MapPin size={14} /> Thalawakele – Kandy District, Sri Lanka</div>
          </div>
          <div className="hero-badge">
            <span><Leaf size={19} /></span>
            <strong>Growing trust</strong>
            <small>from leaf to cup</small>
          </div>
        </section>

        <section className="features-section" id="features">
          <div className="section-heading">
            <p className="eyebrow green">KEY FEATURES</p>
            <h2>Everything You Need</h2>
            <p>One connected system for a safer, more sustainable tea industry.</p>
          </div>
          <div className="feature-grid page-width">
            {features.map(({ icon: Icon, title, text }) => (
              <article className="feature-card" key={title}>
                <div className="icon-circle"><Icon size={27} strokeWidth={2.2} /></div>
                <h3>{title}</h3>
                <p>{text}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="audience-section" id="about">
          <div className="audience-copy">
            <p className="eyebrow green">WHO IT&apos;S FOR</p>
            <h2>Built for Your Organization</h2>
            <p>Designed for factory managers, assistant managers and estate managers in the tea industry.</p>
            <div className="audience-list">
              <span><Factory size={18} /> Factory Manager</span>
              <span><UserRound size={18} /> Assistant Manager</span>
              <span><Sprout size={18} /> Estate Manager</span>
            </div>
          </div>
          <div className="estate-image">
            <div className="image-label"><MapPin size={15} /><span>Main Branch – Thalawakele<small>Kandy District</small></span></div>
          </div>
        </section>

        <section className="testimonials-section">
          <div className="section-heading">
            <p className="eyebrow green">WHAT OUR USERS SAY</p>
            <h2>Trusted by Tea Industry Professionals</h2>
          </div>
          <div className="testimonial-grid page-width">
            {testimonials.map((testimonial) => (
              <article className="testimonial-card" key={testimonial.name}>
                <div className="avatar">
                  <img src={testimonial.image} alt="" />
                  <span>{testimonial.initials}</span>
                </div>
                <div>
                  <p>“{testimonial.quote}”</p>
                  <strong>{testimonial.name}</strong>
                  <small>{testimonial.role}</small>
                </div>
              </article>
            ))}
          </div>
        </section>

        <section className="cta-section" id="contact">
          <div className="cta-inner page-width">
            <div>
              <p className="eyebrow">GET STARTED TODAY</p>
              <h2>Join PureTeaAgro</h2>
              <p>Be part of a smarter, safer and more sustainable<br className="desktop-only" /> tea industry.</p>
            </div>
            <form className="signup-form" onSubmit={handleSignup}>
              <label><UserRound size={16} /><input required name="name" type="text" placeholder="Your Name" aria-label="Your Name" /></label>
              <label><Mail size={16} /><input required name="email" type="email" placeholder="Your Email" aria-label="Your Email" /></label>
              <label><Users size={16} /><select required name="category" defaultValue="" aria-label="Select your category">
                <option value="" disabled>Select Your Category</option>
                <option value="factory-manager">Factory Manager</option>
                <option value="assistant-manager">Assistant Manager</option>
                <option value="estate-manager">Estate Manager</option>
                <option value="system-administrator">System Administrator</option>
              </select></label>
              <button className="primary-button" type="submit">Sign Up Now <ArrowRight size={17} /></button>
            </form>
          </div>
        </section>
      </main>

      <footer className="footer">
        <div className="footer-main page-width">
          <div className="footer-brand">
            <a className="brand" href="#home"><img src="/logo.png" alt="PureTeaAgro" /><span>pureTeaAgro</span></a>
            <p>Traceability <i /> Compliance <i /> Sustainability</p>
          </div>
          <div className="footer-nav"><a href="#home">Home</a><a href="#about">About</a><a href="#features">Features</a><a href="#contact">Contact</a></div>
          <div className="footer-contact">
            <span><Mail size={13} /> info@pureteaagro.lk</span>
            <span><span className="phone">⌕</span> +94 81 234 5678</span>
            <span><MapPin size={13} /> Thalawakele, Kandy District, Sri Lanka</span>
          </div>
          <div className="socials"><a href="#contact" aria-label="LinkedIn"><Linkedin size={15} /></a><a href="#contact" aria-label="YouTube"><Youtube size={15} /></a></div>
        </div>
        <div className="copyright">© 2026 PureTeaAgro. All rights reserved.</div>
      </footer>

      {screen === "registration" && (
        <div className="screen-overlay">
          <section className="registration-screen" aria-labelledby="registration-title">
            <div className="registration-brand">
              <a className="brand" href="#home" onClick={() => setScreen("home")}><img src="/logo.png" alt="PureTeaAgro" /><span>pureTeaAgro</span></a>
              <span>Smart Traceability &nbsp; • &nbsp; Better Tea &nbsp; • &nbsp; A Sustainable Future</span>
            </div>
            <div className="registration-layout">
              <aside className="registration-intro">
                <p className="eyebrow green">JOIN PURETEAAGRO</p>
                <h1>Manage your factory,<br />ensure quality.</h1>
                <p>Track from leaf to cup with a smarter, safer tea industry.</p>
                <div className="registration-benefits">
                  <span><Leaf size={20} /><strong>Traceability</strong><small>From farm to factory</small></span>
                  <span><ShieldCheck size={20} /><strong>Compliance</strong><small>Meet industry standards</small></span>
                  <span><Factory size={20} /><strong>Efficiency</strong><small>Simplify factory operations</small></span>
                  <span><BarChart3 size={20} /><strong>Growth</strong><small>A stronger tea industry</small></span>
                </div>
              </aside>
              <form className="registration-card" onSubmit={handleRegistrationNext}>
                <div className="registration-heading">
                  <div className="registration-logo"><img src="/logo.png" alt="" /></div>
                  <div><h2 id="registration-title">Factory Manager Registration</h2><p>Create your account to manage factory operations and approvals.</p></div>
                </div>
                <div className="stepper">
                  {["Personal Information", "Organization Details", "Account Security", "Review & Submit"].map((label, index) => (
                    <div className={registrationStep >= index + 1 ? "step active" : "step"} key={label}>
                      <span>{index + 1}</span><small>{label}</small>
                    </div>
                  ))}
                </div>
                {registrationStep === 1 && (
                  <div className="registration-panel">
                    <div className="panel-heading"><UserRound size={18} /><div><h3>1. Personal Information</h3><p>Tell us about yourself</p></div></div>
                    <div className="form-grid">
                      <Field label="Full Name" value={registrationData.fullName} onChange={(value) => updateRegistrationField("fullName", value)} placeholder="Enter your full name" icon={<UserRound size={16} />} />
                      <Field label="NIC Number" value={registrationData.nicNumber} onChange={(value) => updateRegistrationField("nicNumber", value)} placeholder="Enter your NIC number" icon={<UserRound size={16} />} />
                      <Field label="Mobile Number" type="tel" value={registrationData.mobileNumber} onChange={(value) => updateRegistrationField("mobileNumber", value)} placeholder="Enter your mobile number" icon={<span className="field-symbol">⌕</span>} />
                      <Field label="Email Address" type="email" value={registrationData.email} onChange={(value) => updateRegistrationField("email", value)} placeholder="Enter your email address" icon={<Mail size={16} />} />
                      <Field className="full-width" label="Address" value={registrationData.address} onChange={(value) => updateRegistrationField("address", value)} placeholder="Enter your address" icon={<MapPin size={16} />} />
                    </div>
                    <div className="account-note"><Factory size={20} /><p><strong>Factory Manager Account</strong><small>This account will give you access to manage factory operations, approvals, and traceability records.</small></p></div>
                  </div>
                )}
                {registrationStep === 2 && (
                  <div className="registration-panel">
                    <div className="panel-heading"><Factory size={18} /><div><h3>2. Organization Details</h3><p>Provide your factory and organization information</p></div></div>
                    <div className="form-grid">
                      <Field className="full-width" label="Factory Name" value={registrationData.factoryName} onChange={(value) => updateRegistrationField("factoryName", value)} placeholder="Enter factory name" icon={<Factory size={16} />} />
                      <Field className="full-width" label="Factory Address" value={registrationData.factoryAddress} onChange={(value) => updateRegistrationField("factoryAddress", value)} placeholder="Enter factory address" icon={<MapPin size={16} />} />
                      <SelectField label="District" value={registrationData.district} onChange={(value) => updateRegistrationField("district", value)} options={["Kandy", "Nuwara Eliya", "Ratnapura", "Badulla"]} />
                      <SelectField label="Factory Type" value={registrationData.factoryType} onChange={(value) => updateRegistrationField("factoryType", value)} options={["Tea Factory", "Processing Factory", "Blending Factory"]} />
                      <Field className="full-width" label="Organization (if applicable)" value={registrationData.organization} onChange={(value) => updateRegistrationField("organization", value)} placeholder="Enter organization name" icon={<Factory size={16} />} required={false} />
                    </div>
                  </div>
                )}
                {registrationStep === 3 && (
                  <div className="registration-panel security-panel">
                    <div className="panel-heading"><LockKeyhole size={18} /><div><h3>3. Account Security</h3><p>Create a secure password for your account</p></div></div>
                    <PasswordField label="Password" value={registrationData.password} onChange={(value) => { setPasswordError(""); updateRegistrationField("password", value); }} visible={showPassword} onToggle={() => setShowPassword((visible) => !visible)} />
                    <PasswordField label="Confirm Password" value={registrationData.confirmPassword} onChange={(value) => { setPasswordError(""); updateRegistrationField("confirmPassword", value); }} visible={showConfirmPassword} onToggle={() => setShowConfirmPassword((visible) => !visible)} />
                    {passwordError && <p className="form-error">{passwordError}</p>}
                  </div>
                )}
                {registrationStep === 4 && (
                  <div className="registration-panel review-panel">
                    <div className="panel-heading"><CheckCircle2 size={18} /><div><h3>4. Review &amp; Submit</h3><p>Please check your information before submitting</p></div></div>
                    <div className="review-grid">
                      <ReviewGroup title="Personal Information" values={[["Full Name", registrationData.fullName], ["NIC Number", registrationData.nicNumber], ["Mobile Number", registrationData.mobileNumber], ["Email Address", registrationData.email], ["Address", registrationData.address]]} />
                      <ReviewGroup title="Organization Details" values={[["Factory Name", registrationData.factoryName], ["Factory Address", registrationData.factoryAddress], ["District", registrationData.district], ["Factory Type", registrationData.factoryType]]} />
                    </div>
                    <div className="account-note"><LockKeyhole size={20} /><p><strong>Account Security</strong><small>Password: ••••••••</small></p></div>
                  </div>
                )}
                <div className="registration-actions">
                  <button className="secondary-button" type="button" onClick={handleRegistrationBack}><ArrowLeft size={15} /> {registrationStep === 1 ? "Cancel" : "Back"}</button>
                  <button className="primary-button" type="submit">{registrationStep === 4 ? "Submit Registration" : "Next"} <ArrowRight size={16} /></button>
                </div>
              </form>
            </div>
            <div className="registration-footer">© 2026 PureTeaAgro. All rights reserved.</div>
          </section>
        </div>
      )}

      {screen === "success" && (
        <div className="screen-overlay centered-overlay">
          <section className="success-screen">
            <CheckCircle2 size={92} className="success-icon" />
            <h2>Registration Successful!</h2>
            <p>Your factory manager account has been created successfully.<br />You can now sign in to access the system.</p>
            <div className="success-account"><Factory size={20} /><p><strong>Account Details</strong><span>Factory Name <b>{registrationData.factoryName || "Your Factory"}</b></span><span>User Role <b>Factory Manager</b></span></p></div>
            <button className="primary-button" onClick={() => setScreen("login")}>Go to Login <ArrowRight size={16} /></button>
            <button className="text-button" onClick={() => setScreen("home")}>Back to Home</button>
          </section>
        </div>
      )}

      {screen === "login" && (
        <div className="screen-overlay login-overlay">
          <section className="login-screen">
            <a className="brand login-brand" href="#home" onClick={() => setScreen("home")}><img src="/logo.png" alt="PureTeaAgro" /><span>pureTeaAgro</span></a>
            <h2>Welcome Back</h2>
            <p>Sign in to your account</p>
            <form onSubmit={(event) => {
              event.preventDefault();
              if (!registeredProfile || (loginIdentifier !== registeredProfile.email && loginIdentifier !== registeredProfile.nicNumber) || loginPassword !== registeredProfile.password) {
                setLoginError("Invalid email/NIC number or password.");
                return;
              }
              setLoginError("");
              setScreen("dashboard");
            }}>
              <label><UserRound size={16} /><span>Email or NIC Number</span><input required value={loginIdentifier} onChange={(event) => { setLoginError(""); setLoginIdentifier(event.target.value); }} type="text" placeholder="Enter your email or NIC number" /></label>
              <label><LockKeyhole size={16} /><span>Password</span><input required value={loginPassword} onChange={(event) => { setLoginError(""); setLoginPassword(event.target.value); }} type="password" placeholder="Enter your password" /></label>
              {loginError && <p className="form-error">{loginError}</p>}
              <a className="forgot-password" href="#login">Forgot Password?</a>
              <button className="primary-button" type="submit">Login <ArrowRight size={16} /></button>
            </form>
            <small>Don&apos;t have an account? <button className="text-button" onClick={() => setScreen("home")}>Register Now</button></small>
          </section>
        </div>
      )}

    </div>
  );
}

function LoginRequired({ onLogin }: { onLogin: () => void }) {
  return <div className="screen-overlay centered-overlay"><section className="success-screen"><h2>Sign in required</h2><p>Your registered manager profile is not available in this session.</p><button className="primary-button" onClick={onLogin}>Go to Login <ArrowRight size={16} /></button></section></div>;
}

function Dashboard({ profile, onProfileUpdated, onLogout }: { profile: ProfileSettings; onProfileUpdated: (profile: ProfileSettings) => void; onLogout: () => void }) {
  const [activeSection, setActiveSection] = useState("Dashboard");
  const [selectedApproval, setSelectedApproval] = useState<string[] | null>(null);
  const [approvalStatus, setApprovalStatus] = useState("Pending");
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [readNotifications, setReadNotifications] = useState<string[]>([]);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const notifications = [
    ["approval", "Approval Required", "Chemical order CH-0042 needs your review.", "Today, 10:30 AM"],
    ["alert", "Compliance Alert", "PHI check required for COL-000124.", "Yesterday, 04:15 PM"],
    ["report", "Report Export Available", "Your Production & Grades report is ready.", "Yesterday, 02:20 PM"],
    ["dispatch", "Dispatch Verification Required", "Dispatch D-00045 is waiting for verification.", "21 Oct 2026, 11:10 AM"],
    ["user", "New User Account", "A new Assistant Manager account was created.", "20 Oct 2026, 09:40 AM"],
  ];
  const unreadCount = notifications.filter(([id]) => !readNotifications.includes(id)).length;
  const markNotificationRead = (id: string) => setReadNotifications((current) => current.includes(id) ? current : [...current, id]);
  const navItems = [
    [LayoutDashboard, "Dashboard"],
    [ClipboardCheck, "Approvals"],
    [Leaf, "Green Leaf & Batches"],
    [ShieldCheck, "PHI & Compliance"],
    [Factory, "Production & Grades"],
    [Truck, "Dispatch & Inventory"],
    [UserRound, "User Management"],
    [ClipboardList, "Audit Logs"],
    [PackageCheck, "Reports & Certificates"],
  ] as const;
  const approvals = [
    ["CH-0042", "Chemical Order", "02 Oct 2026"],
    ["PB-0018", "Processing Batch", "01 Oct 2026"],
    ["TB-0032", "Tea Batch Release", "30 Sep 2026"],
    ["DV-0007", "Dispatch Verification", "29 Sep 2026"],
    ["SR-0011", "Supplier Registration", "28 Sep 2026"],
  ];
  return (
    <div className="dashboard-screen">
      <aside className="dashboard-sidebar">
        <div className="dashboard-logo"><img src="/logo.png" alt="PureTeaAgro" /><strong>pureTeaAgro</strong></div>
        <nav>{navItems.map(([Icon, label]) => <button className={activeSection === label ? "dashboard-nav active" : "dashboard-nav"} key={label} onClick={() => setActiveSection(label)}><Icon size={15} />{label}</button>)}</nav>
        <div className="sidebar-footer"><img src="/logo.png" alt="" /><small>PureTeaAgro<br />Thalawakele, Kandy District</small></div>
      </aside>
      <main className="dashboard-main">
        {activeSection === "Dashboard" && <header className="dashboard-header">
          <div><h1>{activeSection}</h1><p>{activeSection === "Dashboard" ? "Overview of factory operations and key activities" : "Review and manage factory operations"}</p></div>
          <div className="dashboard-user"><button className="notification-bell" onClick={() => { setProfileMenuOpen(false); setNotificationsOpen((open) => !open); }} aria-label="View notifications"><Bell size={16} />{unreadCount > 0 && <b>{unreadCount}</b>}</button><button className="settings-button" onClick={() => { setNotificationsOpen(false); setProfileMenuOpen(false); setActiveSection("Settings"); }} aria-label="Open settings"><Settings size={15} /></button><button className="profile-trigger" onClick={() => { setNotificationsOpen(false); setProfileMenuOpen((open) => !open); }}><span className="user-avatar">K</span><span><strong>{profile.name}</strong><small>Factory Manager</small></span><ChevronDown size={14} /></button></div>
        </header>}
        {notificationsOpen && <NotificationDropdown notifications={notifications} readNotifications={readNotifications} onRead={markNotificationRead} onViewAll={() => { setNotificationsOpen(false); setActiveSection("Notifications"); }} />}
        {profileMenuOpen && <ProfileMenu profile={profile} onViewProfile={() => { setProfileMenuOpen(false); setActiveSection("Profile"); }} onSettings={() => { setProfileMenuOpen(false); setActiveSection("Settings"); }} onLogout={onLogout} />}
        {activeSection === "Dashboard" && <section className="dashboard-stats">
          <DashboardStat icon={<ClipboardCheck />} title="Pending Approvals" value="5" tone="green" onView={() => setActiveSection("Approvals")} />
          <DashboardStat icon={<Leaf />} title="Active Batches" value="4" tone="green" onView={() => setActiveSection("Green Leaf & Batches")} />
          <DashboardStat icon={<span className="alert-symbol">!</span>} title="Compliance Alerts" value="2" tone="orange" onView={() => setActiveSection("PHI & Compliance")} />
          <DashboardStat icon={<Truck />} title="Pending Dispatches" value="3" tone="green" onView={() => setActiveSection("Dispatch & Inventory")} />
        </section>}
        {activeSection === "Dashboard" && <section className="dashboard-content-grid">
          <div className="dashboard-panel approvals-panel">
            <div className="panel-title"><h2>Pending Approvals</h2><button onClick={() => setActiveSection("Approvals")}>View All <ArrowRight size={12} /></button></div>
            <div className="approval-table"><div className="approval-row table-heading"><span>Record ID</span><span>Description</span><span>Date</span><span>Status</span><span>Action</span></div>{approvals.map((approval) => <div className="approval-row" key={approval[0]}><span>{approval[0]}</span><span>{approval[1]}</span><span>{approval[2]}</span><span><b className="pending-pill">{approvalStatus}</b></span><button onClick={() => { setSelectedApproval(approval); setApprovalStatus("Pending"); }}>View Details</button></div>)}</div>
          </div>
          <div className="dashboard-side-panels">
            <div className="dashboard-panel activity-panel"><div className="panel-title"><h2>Recent Factory Activity</h2></div><Activity icon={<Leaf />} text="Green leaf record added" date="02 Oct 2026 · 10:30 AM" /><Activity icon={<ClipboardCheck />} text="Batch B-2026-004 updated" date="02 Oct 2026 · 09:15 AM" /><Activity icon={<PackageCheck />} text="Chemical order submitted" date="01 Oct 2026 · 04:40 PM" /><Activity icon={<Truck />} text="Dispatch record completed" date="01 Oct 2026 · 02:10 PM" /><button className="view-all-button">View All <ArrowRight size={12} /></button></div>
            <div className="dashboard-panel compliance-panel"><div className="panel-title"><h2>Compliance Alert Summary</h2></div><div className="compliance-summary"><span className="large-alert">!</span><p><strong>2 Active Alerts</strong><small>Requires attention</small></p><button onClick={() => setActiveSection("PHI & Compliance")}>View Details <ArrowRight size={11} /></button></div></div>
          </div>
        </section>}
        {selectedApproval && <ApprovalDetails approval={selectedApproval} status={approvalStatus} onAction={setApprovalStatus} onClose={() => setSelectedApproval(null)} />}
        {activeSection === "Approvals" && <ApprovalsPage />}
        {activeSection === "Green Leaf & Batches" && <GreenLeafPage />}
        {activeSection === "PHI & Compliance" && <CompliancePage />}
        {activeSection === "Production & Grades" && <ProductionPage />}
        {activeSection === "Dispatch & Inventory" && <DispatchPage />}
        {activeSection === "User Management" && <UserManagementPage />}
        {activeSection === "Audit Logs" && <AuditLogsPage />}
        {activeSection === "Reports & Certificates" && <ReportsPage />}
        {activeSection === "Notifications" && <NotificationsPage />}
        {activeSection === "Settings" && <SettingsPage profile={profile} onProfileUpdated={onProfileUpdated} />}
        {activeSection === "Profile" && <ManagerProfilePage profile={profile} onProfileUpdated={onProfileUpdated} onOpenSettings={() => setActiveSection("Settings")} onLogout={onLogout} />}
        {![ "Dashboard", "Approvals", "Green Leaf & Batches", "PHI & Compliance", "Production & Grades", "Dispatch & Inventory", "User Management", "Audit Logs", "Reports & Certificates", "Notifications", "Settings", "Profile" ].includes(activeSection) && <section className="dashboard-placeholder"><ClipboardList size={34} /><h2>{activeSection}</h2><p>This section is ready to be configured for factory operations.</p></section>}
      </main>
      <button className="dashboard-logout" onClick={onLogout}>Logout</button>
    </div>
  );
}

function NotificationDropdown({ notifications, readNotifications, onRead, onViewAll }: { notifications: string[][]; readNotifications: string[]; onRead: (id: string) => void; onViewAll: () => void }) {
  return <div className="notification-dropdown"><div className="notification-dropdown-heading"><h3>Notifications</h3><b>{notifications.filter(([id]) => !readNotifications.includes(id)).length}</b><button onClick={() => notifications.forEach(([id]) => onRead(id))}>Mark all as read</button></div>{notifications.map(([id, title, text, time]) => <button className={readNotifications.includes(id) ? "notification-item read" : "notification-item"} key={id} onClick={() => onRead(id)}><span className={`notification-type ${id}`}><Bell size={13} /></span><span><strong>{title}</strong><small>{text}</small><em>{time}</em></span>{!readNotifications.includes(id) && <b className="unread-dot" />}</button>)}<button className="view-notifications-button" onClick={onViewAll}>View All Notifications <ArrowRight size={12} /></button></div>;
}

function NotificationsPage() {
  const [read, setRead] = useState<string[]>([]);
  const notifications = [
    ["n1", "Approval Required", "Chemical order CH-0042 needs your review.", "Today, 10:30 AM", "Approval"],
    ["n2", "Compliance Alert", "PHI check required for COL-000124.", "Yesterday, 04:15 PM", "Compliance"],
    ["n3", "Report Export Available", "Production & Grades report is ready.", "Yesterday, 02:20 PM", "Reports"],
    ["n4", "Dispatch Verification Required", "Dispatch D-00045 is waiting for verification.", "21 Oct 2026, 11:10 AM", "Dispatch"],
    ["n5", "New User Account", "A new Assistant Manager account was created.", "20 Oct 2026, 09:40 AM", "User Management"],
    ["n6", "Green Leaf Collection Received", "Collection COL-000125 was received.", "19 Oct 2026, 08:25 AM", "Collection"],
  ];
  return <section className="notifications-page feature-page"><SectionHeader title="Notifications" subtitle="View all system notifications and updates" /><div className="notifications-toolbar"><label><span>⌕</span><input placeholder="Search notifications..." /></label><button className="notification-filter active">All ({notifications.length})</button><button className="notification-filter" onClick={() => setRead(notifications.map(([id]) => id))}>Unread ({notifications.filter(([id]) => !read.includes(id)).length})</button><button className="notification-filter">Important (2)</button><button className="mark-all-button" onClick={() => setRead(notifications.map(([id]) => id))}>Mark All as Read</button></div><div className="notifications-table-panel"><div className="notification-table-row table-heading"><span>Title</span><span>Related Record</span><span>Date &amp; Time</span><span>Status</span><span>Action</span></div>{notifications.map(([id, title, text, time, type]) => <div className="notification-table-row" key={id}><span><strong>{title}</strong><small>{text}</small></span><span>{type}</span><span>{time}</span><span><b className={read.includes(id) ? "read-status" : "unread-status"}>{read.includes(id) ? "Read" : "Unread"}</b></span><button onClick={() => setRead((current) => current.includes(id) ? current : [...current, id])}>View</button></div>)}</div><p className="table-footer">Showing 1-6 of 24 <span>‹ &nbsp; 1 &nbsp; 2 &nbsp; ›</span></p></section>;
}

function SettingsPage({ profile, onProfileUpdated }: { profile: ProfileSettings; onProfileUpdated: (profile: ProfileSettings) => void }) {
  const [emailNotifications, setEmailNotifications] = useState(true);
  const [systemAlerts, setSystemAlerts] = useState(true);
  const [language, setLanguage] = useState("English");
  const [displayDensity, setDisplayDensity] = useState("Comfortable");
  const [showProfileForm, setShowProfileForm] = useState(false);
  const [message, setMessage] = useState("");
  const saveSettings = () => setMessage("Settings saved successfully.");
  return <section className="settings-page feature-page">
    <SectionHeader title="Settings" subtitle="Manage your account and application preferences" />
    <div className="settings-grid">
      <section className="settings-card account-card"><div className="settings-card-heading"><UserRound size={17} /><h3>Account</h3></div><dl><dt>Name</dt><dd>{profile.name}</dd><dt>Email</dt><dd>{profile.email}</dd><dt>Contact Number</dt><dd>{profile.contact}</dd><dt>Factory</dt><dd>{profile.factory}</dd></dl><button className="settings-outline-button" onClick={() => setShowProfileForm(true)}>Edit Profile</button></section>
      <section className="settings-card"><div className="settings-card-heading"><LockKeyhole size={17} /><h3>Security</h3></div><button className="settings-link-button" onClick={() => setMessage("Change password form is ready.")}>Change Password <ChevronDown size={14} /></button><button className="settings-link-button" onClick={() => setMessage("Session information is up to date.")}>Login &amp; Session Information <ChevronDown size={14} /></button><p className="last-login"><Monitor size={13} /> Last login: 02 Oct 2026, 08:45 AM</p></section>
      <section className="settings-card"><div className="settings-card-heading"><Bell size={17} /><h3>Notifications</h3></div><SettingToggle label="Email Notifications" enabled={emailNotifications} onToggle={() => setEmailNotifications((enabled) => !enabled)} /><SettingToggle label="System Alerts" enabled={systemAlerts} onToggle={() => setSystemAlerts((enabled) => !enabled)} /><button className="settings-link-button" onClick={() => setMessage("Notification preferences opened.")}>Manage notification preferences <ChevronDown size={14} /></button></section>
      <section className="settings-card"><div className="settings-card-heading"><Monitor size={17} /><h3>Display</h3></div><label className="settings-select-row"><span>Language</span><select value={language} onChange={(event) => setLanguage(event.target.value)}><option>English</option><option>Sinhala</option><option>Tamil</option></select></label><label className="settings-select-row"><span>Display Density</span><select value={displayDensity} onChange={(event) => setDisplayDensity(event.target.value)}><option>Comfortable</option><option>Compact</option></select></label></section>
    </div>
    <section className="settings-card system-card"><div className="settings-card-heading"><Settings size={17} /><h3>System Information</h3></div><dl><dt>Application Name</dt><dd>PureTeaAgro</dd><dt>Application</dt><dd>v1.0.0</dd></dl><div className="settings-footer-actions"><button className="secondary-button" onClick={() => setMessage("Changes cancelled.")}>Cancel</button><button className="primary-button" onClick={saveSettings}><Save size={14} /> Save Changes</button></div></section>
    {showProfileForm && <ProfileForm profile={profile} onClose={() => setShowProfileForm(false)} onSaved={(updated) => { onProfileUpdated(updated); setShowProfileForm(false); setMessage("Profile updated successfully."); }} />}
    {message && <p className="action-feedback page-feedback">{message} <button onClick={() => setMessage("")}>×</button></p>}
  </section>;
}

function ProfileMenu({ profile, onViewProfile, onSettings, onLogout }: { profile: ProfileSettings; onViewProfile: () => void; onSettings: () => void; onLogout: () => void }) {
  return <div className="profile-menu"><div className="profile-menu-heading"><span className="profile-avatar">{profile.name.split(" ").map((part) => part[0]).join("")}</span><p><strong>{profile.name}</strong><small>Factory Manager</small></p></div><button onClick={onViewProfile}><UserRound size={16} />View Profile <ChevronDown size={14} /></button><button onClick={onSettings}><Settings size={16} />Account Settings <ChevronDown size={14} /></button><button className="logout-menu-button" onClick={onLogout}><LogOut size={16} />Logout <ChevronDown size={14} /></button></div>;
}

function ManagerProfilePage({ profile, onProfileUpdated, onOpenSettings, onLogout }: { profile: ProfileSettings; onProfileUpdated: (profile: ProfileSettings) => void; onOpenSettings: () => void; onLogout: () => void }) {
  const [editing, setEditing] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [message, setMessage] = useState("");
  return <section className="manager-profile-page feature-page">
    <SectionHeader title="Manager Profile" subtitle="View and manage your account information" />
    <div className="manager-profile-card"><div className="manager-summary"><span className="large-profile-avatar">{profile.name.split(" ").map((part) => part[0]).join("")}</span><div><h2>{profile.name}</h2><span className="role-pill">Factory Manager</span><p>▣ &nbsp; Employee ID: {profile.employeeId}</p><p>✉ &nbsp; {profile.email}</p><p>⌕ &nbsp; {profile.contact}</p><p>▦ &nbsp; {profile.factory}</p></div></div><div className="profile-actions"><button onClick={() => setEditing(true)}><Pencil size={15} /> Edit Profile <ChevronDown size={13} /></button><button onClick={() => setShowPassword(true)}><LockKeyhole size={15} /> Change Password <ChevronDown size={13} /></button><button onClick={onOpenSettings}><Settings size={15} /> Account Settings <ChevronDown size={13} /></button><button className="profile-logout" onClick={onLogout}><LogOut size={15} /> Logout <ChevronDown size={13} /></button></div></div>
    <div className="profile-information-card settings-card"><div className="settings-card-heading"><UserRound size={17} /><h3>Profile Information</h3></div><div className="profile-fields"><ProfileValue label="Full Name" value={profile.name} editable onEdit={() => setEditing(true)} /><ProfileValue label="Employee ID" value={profile.employeeId} locked /><ProfileValue label="Email Address" value={profile.email} editable onEdit={() => setEditing(true)} /><ProfileValue label="Phone Number" value={profile.contact} editable onEdit={() => setEditing(true)} /><ProfileValue label="Factory" value={profile.factory} /><ProfileValue label="Role" value="Factory Manager" locked /></div></div>
    <div className="settings-card account-summary-card"><div className="settings-card-heading"><UserRound size={17} /><h3>Account Details</h3></div><div className="account-summary-grid"><span><small>Account Status</small><b className="user-status active">● Active</b></span><span><small>Last Login</small><strong>02 Oct 2026<br />08:45 AM</strong></span><span><small>Joined Date</small><strong>01 Jan 2024</strong></span><span><small>Assigned Factory</small><strong>{profile.factory}</strong></span></div></div>
    {editing && <ProfileEditModal profile={profile} onClose={() => setEditing(false)} onSaved={(updated) => { onProfileUpdated(updated); setEditing(false); setMessage("Profile updated successfully."); }} />}
    {showPassword && <PasswordChangeModal onClose={() => setShowPassword(false)} onSaved={(password) => { onProfileUpdated({ ...profile, password }); setShowPassword(false); setMessage("Password changed successfully."); }} />}
    {message && <p className="action-feedback page-feedback">{message} <button onClick={() => setMessage("")}>×</button></p>}
  </section>;
}

function ProfileValue({ label, value, editable, locked, onEdit }: { label: string; value: string; editable?: boolean; locked?: boolean; onEdit?: () => void }) {
  return <div className="profile-value"><span><small>{label}</small><strong>{value}</strong></span>{locked ? <LockKeyhole size={12} /> : editable && <button onClick={onEdit} aria-label={`Edit ${label}`}><Pencil size={12} /></button>}</div>;
}

function ProfileEditModal({ profile, onClose, onSaved }: { profile: ProfileSettings; onClose: () => void; onSaved: (profile: ProfileSettings) => void }) {
  const [name, setName] = useState(profile.name);
  const [email, setEmail] = useState(profile.email);
  const [contact, setContact] = useState(profile.contact);
  return <div className="action-modal-backdrop"><form className="action-modal" onSubmit={(event) => { event.preventDefault(); onSaved({ ...profile, name, email, contact }); }}><button type="button" className="modal-close" onClick={onClose}>×</button><h2>Edit Profile</h2><p>Update your manager profile information.</p><label>Full Name<input required value={name} onChange={(event) => setName(event.target.value)} /></label><label>Email Address<input required type="email" value={email} onChange={(event) => setEmail(event.target.value)} /></label><label>Phone Number<input required value={contact} onChange={(event) => setContact(event.target.value)} /></label><div className="modal-actions"><button type="button" className="secondary-button" onClick={onClose}>Cancel</button><button className="primary-button" type="submit">Save Profile</button></div></form></div>;
}

function PasswordChangeModal({ onClose, onSaved }: { onClose: () => void; onSaved: (password: string) => void }) {
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [error, setError] = useState("");
  return <div className="action-modal-backdrop"><form className="action-modal" onSubmit={(event) => { event.preventDefault(); if (password.length < 8 || password !== confirmation) { setError(password.length < 8 ? "Password must contain at least 8 characters." : "Passwords do not match."); return; } onSaved(password); }}><button type="button" className="modal-close" onClick={onClose}>×</button><h2>Change Password</h2><p>Create a new secure password.</p><label>New Password<input required type="password" minLength={8} value={password} onChange={(event) => { setError(""); setPassword(event.target.value); }} /></label><label>Confirm Password<input required type="password" minLength={8} value={confirmation} onChange={(event) => { setError(""); setConfirmation(event.target.value); }} /></label>{error && <p className="form-error">{error}</p>}<div className="modal-actions"><button type="button" className="secondary-button" onClick={onClose}>Cancel</button><button className="primary-button" type="submit">Update Password</button></div></form></div>;
}

function SettingToggle({ label, enabled, onToggle }: { label: string; enabled: boolean; onToggle: () => void }) {
  return <div className="setting-toggle-row"><span>{label}</span><button className={enabled ? "toggle enabled" : "toggle"} onClick={onToggle} aria-pressed={enabled}>{enabled ? "On" : "Off"}</button></div>;
}

type ProfileSettings = {
  name: string;
  email: string;
  contact: string;
  factory: string;
  nicNumber: string;
  address: string;
  employeeId: string;
  password: string;
};

function ProfileForm({ profile, onClose, onSaved }: { profile: ProfileSettings; onClose: () => void; onSaved: (profile: ProfileSettings) => void }) {
  const [name, setName] = useState(profile.name);
  const [contact, setContact] = useState(profile.contact);
  return <div className="action-modal-backdrop"><form className="action-modal" onSubmit={(event) => { event.preventDefault(); onSaved({ ...profile, name, contact }); }}><button type="button" className="modal-close" onClick={onClose}>×</button><h2>Edit Profile</h2><p>Update your account information.</p><label>Full Name<input required value={name} onChange={(event) => setName(event.target.value)} /></label><label>Contact Number<input required value={contact} onChange={(event) => setContact(event.target.value)} /></label><label>Email Address<input value={profile.email} disabled /></label><div className="modal-actions"><button type="button" className="secondary-button" onClick={onClose}>Cancel</button><button className="primary-button" type="submit">Save Profile</button></div></form></div>;
}

function ApprovalsPage() {
  const [selectedApproval, setSelectedApproval] = useState<string[] | null>(null);
  const [statuses, setStatuses] = useState<Record<string, string>>({});
  const approvals = [
    ["CH-0042", "Chemical Order Book", "Factory Manager", "02 Oct 2026", "Chemical Order"],
    ["PB-0018", "Processing Batch", "Assistant Manager", "01 Oct 2026", "Processing Batch"],
    ["TB-0032", "Tea Batch Release", "Factory Manager", "30 Sep 2026", "Tea Batch Release"],
    ["DV-0007", "Dispatch Verification", "Estate Manager", "29 Sep 2026", "Dispatch Verification"],
    ["SR-0011", "Supplier Registration", "Factory Manager", "28 Sep 2026", "Supplier Registration"],
  ];
  return (
    <section className="approvals-page">
      <div className="approvals-page-heading"><div><h2>Approvals</h2><p>Review and manage pending approvals</p></div><div className="approval-user-actions"><Bell size={15} /><span className="user-avatar">K</span><span><strong>Kamal Perera</strong><small>Factory Manager</small></span><ChevronDown size={13} /></div></div>
      <div className="approval-toolbar"><label><span>⌕</span><input placeholder="Search by record ID..." /></label><select defaultValue="all"><option value="all">Approval Type: All Types</option><option>Chemical Order</option><option>Processing Batch</option></select><button className="filter-pill active">All</button><button className="filter-pill">Pending</button><button className="filter-pill">Approved</button></div>
      <div className="approvals-layout"><div className="approval-list-panel"><div className="approval-detail-row approval-table-heading"><span>Record ID</span><span>Type</span><span>Submitted By</span><span>Submission Date</span><span>Status</span><span>Action</span></div>{approvals.map((approval) => <div className="approval-detail-row" key={approval[0]}><span>{approval[0]}</span><span>{approval[1]}</span><span>{approval[2]}</span><span>{approval[3]}</span><span><b className={`approval-status ${statuses[approval[0]]?.toLowerCase() || "pending"}`}>{statuses[approval[0]] || "Pending"}</b></span><button onClick={() => setSelectedApproval(approval)}>View Details</button></div>)}<p className="approval-note"><CheckCircle2 size={13} /> Approvals are managed by the Factory Manager. You can only view and provide supporting information.</p></div>{selectedApproval && <ApprovalDetails approval={selectedApproval} status={statuses[selectedApproval[0]] || "Pending"} onAction={(status) => setStatuses((current) => ({ ...current, [selectedApproval[0]]: status }))} onClose={() => setSelectedApproval(null)} />}</div>
    </section>
  );
}

function ApprovalDetails({ approval, status, onAction, onClose }: { approval: string[]; status: string; onAction: (status: string) => void; onClose: () => void }) {
  return <aside className="approval-details"><div className="approval-details-title"><h3>Approval Details</h3><button onClick={onClose}>×</button></div><span className={`detail-status approval-status ${status.toLowerCase()}`}>{status}</span><h4>{approval[0]}</h4><dl><dt>Type</dt><dd>{approval[4] || approval[1]}</dd><dt>Submitted By</dt><dd>{approval[2]}</dd><dt>Factory</dt><dd>Thalawakele Tea Factory</dd><dt>Submission Date</dt><dd>{approval[3]} · 10:30 AM</dd></dl><div className="detail-divider" /><h5>Submitted Information</h5><dl><dt>Chemical Name</dt><dd>TeaGuard</dd><dt>Quantity</dt><dd>50 kg</dd><dt>Expected Usage Period</dt><dd>02 Oct 2026 - 20 Dec 2026</dd><dt>Remarks</dt><dd>For plucking activities</dd></dl><h5>Supporting Documents</h5><div className="document-row"><ClipboardList size={16} /> chemical-order.pdf <button onClick={() => onAction("Document downloaded")}>↓</button></div><h5>Traceability &amp; Compliance</h5><div className="traceability-note"><CheckCircle2 size={14} /> No compliance issues found</div><div className="approval-actions"><button onClick={() => onAction("Approved")}><Check size={13} /> Approve</button><button onClick={() => onAction("Rejected")}>× Reject</button><button onClick={() => onAction("Correction Requested")}>Request Correction</button></div>{status !== "Pending" && <p className="action-feedback">Status updated: {status}</p>}</aside>;
}

function SectionHeader({ title, subtitle, user = true }: { title: string; subtitle: string; user?: boolean }) {
  return <div className="section-page-heading"><div><h2>{title}</h2><p>{subtitle}</p></div>{user && <div className="approval-user-actions"><Bell size={15} /><span className="user-avatar">K</span><span><strong>Kamal Perera</strong><small>Factory Manager</small></span><ChevronDown size={13} /></div>}</div>;
}

function FilterBar({ compliance = false }: { compliance?: boolean }) {
  return <div className="feature-filter-bar"><label><span>⌕</span><input placeholder={compliance ? "Search farmer, collection or batch..." : "Search by collection ID..."} /></label><select defaultValue="all"><option value="all">{compliance ? "All Dates" : "All Dates"}</option><option>Today</option><option>This month</option></select><select defaultValue="all-types"><option value="all-types">{compliance ? "All Farmers" : "All Factories"}</option><option>Thalawakele Factory</option><option>Nimal Perera</option></select><select defaultValue="all-status"><option value="all-status">{compliance ? "All Statuses" : "All Statuses"}</option><option>Good</option><option>Review</option></select></div>;
}

function GreenLeafPage() {
  const [selectedCollection, setSelectedCollection] = useState<string[] | null>(null);
  const [showBatchForm, setShowBatchForm] = useState(false);
  const [batchCreated, setBatchCreated] = useState(false);
  const rows = [["COL-000125", "Nimal Perera", "01 Oct 2026", "Good", "25-2026-001", "Received"], ["COL-000124", "Sujith Silva", "01 Oct 2026", "Average", "25-2026-002", "Received"], ["COL-000123", "Kamala Fernando", "30 Sep 2026", "Good", "25-2026-003", "Processing"], ["COL-000122", "Wijaya Perera", "29 Sep 2026", "Poor", "25-2026-004", "Received"], ["COL-000121", "Sarath Kumara", "28 Sep 2026", "Good", "25-2026-005", "Received"]];
  return <section className="feature-page"><SectionHeader title="Green Leaf & Batches" subtitle="Manage green leaf collections and processing batches" /><FilterBar /><div className="feature-stats"><DashboardStat icon={<Leaf />} title="Today's Collections" value="12" tone="green" /><DashboardStat icon={<PackageCheck />} title="Pending Batches" value="3" tone="orange" /><DashboardStat icon={<BarChart3 />} title="Active Batches" value="4" tone="green" /></div><div className="feature-layout"><div className="feature-table-panel"><div className="panel-title"><h2>Collection Records</h2><button onClick={() => setSelectedCollection(rows[0])}>View All <ArrowRight size={12} /></button></div><div className="wide-table"><div className="collection-row table-heading"><span>Collection ID</span><span>Farmer / Supplier</span><span>Collection Date</span><span>Quality</span><span>Batch</span><span>Status</span><span>Action</span></div>{rows.map((row) => <div className="collection-row" key={row[0]}><span>{row[0]}</span><span>{row[1]}</span><span>{row[2]}</span><span className={`quality-${row[3].toLowerCase()}`}>{row[3]}</span><span>{row[4]}</span><span>{row[5]}</span><button onClick={() => setSelectedCollection(row)}>View</button></div>)}</div><p className="table-footer">Showing 1-5 of 12 <span>‹ &nbsp; 1 &nbsp; 2 &nbsp; 3 &nbsp; ›</span></p></div>{selectedCollection && <CollectionDetails collection={selectedCollection} onClose={() => setSelectedCollection(null)} onCreateBatch={() => setShowBatchForm(true)} />}</div>{showBatchForm && <BatchForm collection={selectedCollection} onClose={() => setShowBatchForm(false)} onCreated={() => { setBatchCreated(true); setShowBatchForm(false); }} />}{batchCreated && <p className="action-feedback page-feedback">Batch created successfully for {selectedCollection?.[0]}.</p>}</section>;
}

function CollectionDetails({ collection, onClose, onCreateBatch }: { collection: string[]; onClose: () => void; onCreateBatch: () => void }) {
  return <aside className="feature-details"><div className="approval-details-title"><h3>Collection Details</h3><button onClick={onClose}>×</button></div><span className="detail-status received-status">{collection[5]}</span><h4>{collection[0]}</h4><p className="details-date">{collection[2]} · 10:25 AM</p><div className="detail-divider" /><h5>Farmer &amp; Tea Leaf</h5><div className="farmer-card"><span className="user-avatar">NP</span><p><strong>{collection[1]}</strong><small>Farmer ID: F-0021</small><small>Thalawakele, Kandy</small></p></div><dl><dt>Collection Weight</dt><dd>245 kg</dd><dt>Quality</dt><dd className="quality-good">{collection[3]}</dd></dl><h5>Linked Processing Batch</h5><div className="linked-batch"><strong>{collection[4]}</strong><span>{collection[5]}</span></div><h5>Agrochemical Records</h5><div className="traceability-note"><CheckCircle2 size={14} /> No waiting period issues</div><button className="detail-primary" onClick={onCreateBatch}>Create / View Batch</button></aside>;
}

function BatchForm({ collection, onClose, onCreated }: { collection: string[] | null; onClose: () => void; onCreated: () => void }) {
  return <div className="action-modal-backdrop"><form className="action-modal" onSubmit={(event) => { event.preventDefault(); onCreated(); }}><button type="button" className="modal-close" onClick={onClose}>×</button><h2>{collection?.[4] ? "Processing Batch Details" : "Create Processing Batch"}</h2><p>Collection: {collection?.[0] || "Selected collection"}</p><label>Batch Name<input required defaultValue={collection?.[4] || "New Tea Batch"} /></label><label>Processing Date<input required type="date" /></label><label>Notes<textarea placeholder="Add processing notes" /></label><div className="modal-actions"><button type="button" className="secondary-button" onClick={onClose}>Cancel</button><button className="primary-button" type="submit">{collection?.[4] ? "Save Batch" : "Create Batch"}</button></div></form></div>;
}

function CompliancePage() {
  const [selectedRecord, setSelectedRecord] = useState<string[] | null>(null);
  const rows = [["COL-000124", "Nimal Perera", "15 Sep 2026", "Glyphosate", "05 Oct 2026", "Good"], ["COL-000123", "Sudath Silva", "12 Sep 2026", "Oxyfluor...", "05 Oct 2026", "Good"], ["B-2026-006", "Wijaya Perera", "05 Sep 2026", "Mancozeb", "25 Sep 2026", "Good"], ["COL-000122", "Kamala Fernando", "01 Sep 2026", "Paraquat", "20 Sep 2026", "Alert"], ["B-2026-005", "Nimal Perera", "24 Aug 2026", "Imidacloprid", "15 Sep 2026", "Review"]];
  return <section className="feature-page"><SectionHeader title="PHI & Compliance" subtitle="Track chemical usage and ensure compliance" /><div className="feature-filter-bar compliance-filters"><label><span>⌕</span><input placeholder="Search farmer, collection or batch..." /></label><select defaultValue="all"><option value="all">All Dates</option></select><select defaultValue="all"><option value="all">All Chemicals</option></select><select defaultValue="all"><option value="all">All Statuses</option></select></div><div className="feature-stats"><DashboardStat icon={<CheckCircle2 />} title="Clear Records" value="18" tone="green" /><DashboardStat icon={<PackageCheck />} title="Under Review" value="3" tone="orange" /><DashboardStat icon={<span className="alert-symbol">!</span>} title="Compliance Alerts" value="2" tone="orange" /></div><div className="feature-layout"><div className="feature-table-panel"><div className="panel-title"><h2>Compliance Records</h2><button onClick={() => setSelectedRecord(rows[0])}>View All <ArrowRight size={12} /></button></div><div className="wide-table"><div className="compliance-row table-heading"><span>Collection / Batch ID</span><span>Farmer</span><span>Chemical Applied Date</span><span>Chemical Name</span><span>Harvest Date</span><span>Status</span><span>Action</span></div>{rows.map((row) => <div className="compliance-row" key={row[0]}>{row.map((value, index) => <span className={index === 5 ? `status-${value.toLowerCase()}` : ""} key={value}>{value}</span>)}<button className="view-button" onClick={() => setSelectedRecord(row)}>View</button></div>)}</div><p className="table-footer">Showing 1-5 of 20 <span>‹ &nbsp; 1 &nbsp; 2 &nbsp; 3 &nbsp; ›</span></p></div>{selectedRecord && <ComplianceDetails record={selectedRecord} onClose={() => setSelectedRecord(null)} />}</div></section>;
}

function ComplianceDetails({ record, onClose }: { record: string[]; onClose: () => void }) {
  return <aside className="feature-details"><div className="approval-details-title"><h3>Compliance Details</h3><button onClick={onClose}>×</button></div><span className={`detail-status ${record[5] === "Alert" ? "alert-status" : "received-status"}`}>{record[5]}</span><h4>{record[0]}</h4><p className="details-date">{record[1]} · {record[2]}</p><div className="detail-divider" /><h5>Chemical Application</h5><dl><dt>Chemical</dt><dd>{record[3]}</dd><dt>Application Date</dt><dd>{record[2]}</dd><dt>Quantity Applied</dt><dd>25 L</dd><dt>Waiting Period</dt><dd>21 days</dd></dl><h5>Compliance Checks</h5><div className="compliance-check"><CheckCircle2 size={14} /> PHI requirement met</div><div className="compliance-check"><CheckCircle2 size={14} /> No residue concerns</div><h5>Guidance &amp; Waiting Period</h5><div className="guidance-box">Use according to approved guidelines.<br />Review required before harvest.</div><h5>Harvest &amp; Collection</h5><dl><dt>Harvest Date</dt><dd>{record[4]}</dd><dt>Waiting Period</dt><dd>21 days</dd></dl><h5>Review History</h5><div className="review-history">No previous reviews <span>View log →</span></div></aside>;
}

function ProductionPage() {
  const [selectedBatch, setSelectedBatch] = useState<string[] | null>(null);
  const [showUpdateForm, setShowUpdateForm] = useState(false);
  const [stageMessage, setStageMessage] = useState("");
  const batches = [
    ["BATCH-00125", "COL-000125", "02 Oct 2026", "Withering", "OP1", "245 kg", "In Progress"],
    ["BATCH-00124", "COL-000124", "30 Sep 2026", "Rolling", "OP1", "180 kg", "In Progress"],
    ["BATCH-00123", "COL-000123", "28 Sep 2026", "Drying", "BOP", "220 kg", "In Progress"],
    ["BATCH-00122", "COL-000122", "25 Sep 2026", "Sorting", "BOPF", "160 kg", "Completed"],
    ["BATCH-00121", "COL-000121", "22 Sep 2026", "Oxidation", "OP", "200 kg", "Completed"],
  ];
  return <section className="production-page feature-page">
    <SectionHeader title="Production & Grades" subtitle="Monitor production progress and tea grades" />
    <div className="feature-stats production-stats">
      <DashboardStat icon={<Leaf />} title="Active Processing Batches" value="5" tone="green" onView={() => setStageMessage("Showing active processing batches")} />
      <DashboardStat icon={<CheckCircle2 />} title="Completed Batches" value="12" tone="green" onView={() => setStageMessage("Showing completed batches")} />
      <DashboardStat icon={<span className="clock-symbol">◷</span>} title="Under Review" value="2" tone="green" onView={() => setStageMessage("Showing batches under review")} />
    </div>
    <div className="production-layout">
      <div className="feature-table-panel production-table-panel">
        <div className="production-toolbar"><label><span>⌕</span><input placeholder="Search by batch ID or collection ID..." /></label><select defaultValue="all"><option value="all">All Stages</option><option>Withering</option><option>Rolling</option><option>Drying</option><option>Sorting</option></select><select defaultValue="all"><option value="all">All Grades</option><option>OP1</option><option>BOP</option><option>BOPF</option></select><button className="date-filter">▣</button><button className="export-button" onClick={() => window.print()}>⇩ Export PDF</button></div>
        <div className="panel-title"><h2>Processing Batches</h2></div>
        <div className="wide-table"><div className="production-row table-heading"><span>Batch ID</span><span>Collection ID</span><span>Production Date</span><span>Stage</span><span>Grade</span><span>Quantity</span><span>Status</span><span>Actions</span></div>{batches.map((batch) => <div className="production-row" key={batch[0]}><span>{batch[0]}</span><span>{batch[1]}</span><span>{batch[2]}</span><span><b className={`stage-pill ${batch[3].toLowerCase()}`}>{batch[3]}</b></span><span>{batch[4]}</span><span>{batch[5]}</span><span><b className={`batch-status ${batch[6] === "Completed" ? "completed" : "progress"}`}>{batch[6]}</b></span><button className="view-button" onClick={() => { setSelectedBatch(batch); setShowUpdateForm(false); }}>View</button></div>)}</div>
        <p className="table-footer">Showing 1-5 of 12 <span>‹ &nbsp; 1 &nbsp; 2 &nbsp; 3 &nbsp; ›</span></p>
      </div>
      {selectedBatch && <ProductionDetails batch={selectedBatch} onClose={() => setSelectedBatch(null)} onUpdate={() => setShowUpdateForm(true)} onTraceability={() => setStageMessage(`Traceability opened for ${selectedBatch[0]}`)} />}
    </div>
    {showUpdateForm && selectedBatch && <ProductionUpdateForm batch={selectedBatch} onClose={() => setShowUpdateForm(false)} onSaved={(stage) => { setStageMessage(`${selectedBatch[0]} updated to ${stage}.`); setShowUpdateForm(false); }} />}
    {stageMessage && <p className="action-feedback page-feedback">{stageMessage} <button onClick={() => setStageMessage("")}>×</button></p>}
  </section>;
}

function ProductionDetails({ batch, onClose, onUpdate, onTraceability }: { batch: string[]; onClose: () => void; onUpdate: () => void; onTraceability: () => void }) {
  return <aside className="feature-details production-details"><div className="approval-details-title"><h3>Batch Details</h3><button onClick={onClose}>×</button></div><span className="detail-status received-status">{batch[6]}</span><h4>{batch[0]}</h4><p className="details-date">Source Collection</p><div className="linked-batch"><strong>{batch[1]}</strong><span>Nimal Perera (Land 001)</span></div><h5>Processing Records</h5><div className="timeline"><span>Withering<small>02 Oct 2026 · 09:15 AM</small></span><span>Rolling<small>02 Oct 2026 · 11:30 AM</small></span><span>Oxidation<small>02 Oct 2026 · 01:45 PM</small></span><span>Drying<small>02 Oct 2026 · 03:20 PM</small></span><span>Sorting<small>Pending</small></span></div><h5>Grade Assignment</h5><p className="grade-detail">{batch[4]} (Orange Pekoe 1)<br /><strong>Produced Quantity</strong><br />{batch[5]}</p><h5>Responsible Staff</h5><p className="details-date">Saman Kumara (Factory Manager)</p><div className="detail-actions"><button onClick={onTraceability}>View Traceability</button><button onClick={onUpdate}>Update</button></div></aside>;
}

function ProductionUpdateForm({ batch, onClose, onSaved }: { batch: string[]; onClose: () => void; onSaved: (stage: string) => void }) {
  const [stage, setStage] = useState(batch[3]);
  return <div className="action-modal-backdrop"><form className="action-modal" onSubmit={(event) => { event.preventDefault(); onSaved(stage); }}><button type="button" className="modal-close" onClick={onClose}>×</button><h2>Update Production Batch</h2><p>{batch[0]} · {batch[1]}</p><label>Current Stage<select value={stage} onChange={(event) => setStage(event.target.value)}><option>Withering</option><option>Rolling</option><option>Oxidation</option><option>Drying</option><option>Sorting</option><option>Completed</option></select></label><label>Grade<input defaultValue={batch[4]} required /></label><label>Produced Quantity<input defaultValue={batch[5]} required /></label><div className="modal-actions"><button type="button" className="secondary-button" onClick={onClose}>Cancel</button><button type="submit" className="primary-button">Save Update</button></div></form></div>;
}

function DispatchPage() {
  const [activeTab, setActiveTab] = useState<"inventory" | "dispatch">("inventory");
  const [selectedDispatch, setSelectedDispatch] = useState<string[] | null>(null);
  const [dispatchStatuses, setDispatchStatuses] = useState<Record<string, string>>({});
  const [showUpdate, setShowUpdate] = useState(false);
  const inventory = [
    ["BATCH-00125", "OP1", "02 Oct 2026", "245 kg", "In Stock"],
    ["BATCH-00124", "BOP", "01 Oct 2026", "180 kg", "In Stock"],
    ["BATCH-00123", "BOPF", "28 Sep 2026", "220 kg", "In Stock"],
    ["BATCH-00122", "BOP", "25 Sep 2026", "160 kg", "In Stock"],
    ["BATCH-00121", "DUST1", "20 Sep 2026", "120 kg", "In Stock"],
  ];
  const dispatches = [
    ["D-00045", "BATCH-00125", "OP1", "245 kg", "Colombo", "03 Oct 2026", "Verified"],
    ["D-00044", "BATCH-00124", "BOP", "180 kg", "Matara", "02 Oct 2026", "Verified"],
    ["D-00043", "BATCH-00123", "BOPF", "220 kg", "Galle", "01 Oct 2026", "Pending"],
    ["D-00042", "BATCH-00122", "BOP", "160 kg", "Matara", "29 Sep 2026", "Verified"],
    ["D-00041", "BATCH-00121", "DUST1", "120 kg", "Kandy", "25 Sep 2026", "Verified"],
  ];
  const currentStatus = selectedDispatch ? dispatchStatuses[selectedDispatch[0]] || selectedDispatch[6] : "";
  return <section className="feature-page dispatch-page">
    <SectionHeader title="Dispatch & Inventory" subtitle="Manage stock, dispatches and tea inventory" />
    <div className="feature-stats dispatch-stats">
      <DashboardStat icon={<PackageCheck />} title="Packed Stock" value="1,250 kg" tone="green" onView={() => setActiveTab("inventory")} />
      <DashboardStat icon={<Truck />} title="Pending Dispatches" value="6" tone="orange" onView={() => setActiveTab("dispatch")} />
      <DashboardStat icon={<CheckCircle2 />} title="Completed Dispatches" value="18" tone="green" onView={() => setActiveTab("dispatch")} />
    </div>
    <div className="dispatch-tabs"><button className={activeTab === "inventory" ? "active" : ""} onClick={() => setActiveTab("inventory")}>Inventory</button><button className={activeTab === "dispatch" ? "active" : ""} onClick={() => setActiveTab("dispatch")}>Tea Dispatch Book</button><button onClick={() => setActiveTab("dispatch")}>Dispatch Verification</button></div>
    {activeTab === "inventory" ? <div className="dispatch-table-panel"><div className="dispatch-toolbar"><label><span>⌕</span><input placeholder="Search batch ID..." /></label><select defaultValue="all"><option value="all">All Grades</option><option>OP1</option><option>BOP</option><option>BOPF</option></select><button className="export-button" onClick={() => window.print()}>⇩ Export PDF</button></div><div className="wide-table"><div className="inventory-row table-heading"><span>Stock / Batch ID</span><span>Grade</span><span>Packed Date</span><span>Available Weight</span><span>Status</span><span>Action</span></div>{inventory.map((row) => <div className="inventory-row" key={row[0]}>{row.map((value) => <span key={value}>{value}</span>)}<button className="view-button" onClick={() => setSelectedDispatch([row[0], row[0], row[1], row[3], "—", row[2], row[4]])}>View Details</button></div>)}</div><p className="table-footer">Showing 1-5 of 12 <span>‹ &nbsp; 1 &nbsp; 2 &nbsp; 3 &nbsp; ›</span></p></div> : <div className="dispatch-table-panel"><div className="dispatch-toolbar"><label><span>⌕</span><input placeholder="Search dispatch ID or batch..." /></label><select defaultValue="all"><option value="all">All Statuses</option><option>Verified</option><option>Pending</option></select><button className="export-button" onClick={() => window.print()}>⇩ Export PDF</button></div><div className="wide-table"><div className="dispatch-row table-heading"><span>Dispatch ID</span><span>Batch ID</span><span>Tea Grade</span><span>Quantity</span><span>Destination</span><span>Dispatch Date</span><span>Verification</span><span>Action</span></div>{dispatches.map((row) => <div className="dispatch-row" key={row[0]}>{row.map((value) => <span key={value}>{value}</span>)}<button className="view-button" onClick={() => setSelectedDispatch(row)}>View Details</button></div>)}</div><p className="table-footer">Showing 1-5 of 12 <span>‹ &nbsp; 1 &nbsp; 2 &nbsp; 3 &nbsp; ›</span></p></div>}
    {selectedDispatch && <DispatchDetails dispatch={selectedDispatch} status={currentStatus} onClose={() => setSelectedDispatch(null)} onUpdate={() => setShowUpdate(true)} onVerify={() => setDispatchStatuses((current) => ({ ...current, [selectedDispatch[0]]: "Verified" }))} onApprove={() => setDispatchStatuses((current) => ({ ...current, [selectedDispatch[0]]: "Approved" }))} />}
    {showUpdate && selectedDispatch && <DispatchUpdateForm dispatch={selectedDispatch} onClose={() => setShowUpdate(false)} onSaved={() => setShowUpdate(false)} />}
  </section>;
}

function DispatchDetails({ dispatch, status, onClose, onUpdate, onVerify, onApprove }: { dispatch: string[]; status: string; onClose: () => void; onUpdate: () => void; onVerify: () => void; onApprove: () => void }) {
  return <aside className="feature-details dispatch-details"><div className="approval-details-title"><h3>Dispatch Details</h3><button onClick={onClose}>×</button></div><span className="detail-status received-status">{status}</span><h4>{dispatch[0]}</h4><h5>Source Processing Batch</h5><div className="linked-batch"><strong>{dispatch[1]}</strong><span>Tea Grade: {dispatch[2]}</span></div><dl><dt>Packed Quantity</dt><dd>{dispatch[3]}</dd><dt>Dispatch Date</dt><dd>{dispatch[5]}</dd><dt>Destination</dt><dd>{dispatch[4]}</dd></dl><h5>Related Compliance</h5><div className="traceability-note"><CheckCircle2 size={14} /> PHI Valid</div><h5>Supporting Documents</h5><div className="document-row"><ClipboardList size={14} /> Dispatch Note <button onClick={() => window.print()}>↓</button></div><div className="detail-actions dispatch-actions"><button onClick={onVerify}>Verify Dispatch</button><button onClick={onUpdate}>Update</button><button onClick={onApprove}>Approve Dispatch</button></div></aside>;
}

function DispatchUpdateForm({ dispatch, onClose, onSaved }: { dispatch: string[]; onClose: () => void; onSaved: () => void }) {
  return <div className="action-modal-backdrop"><form className="action-modal" onSubmit={(event) => { event.preventDefault(); onSaved(); }}><button type="button" className="modal-close" onClick={onClose}>×</button><h2>Update Dispatch</h2><p>{dispatch[0]} · {dispatch[1]}</p><label>Destination<input required defaultValue={dispatch[4]} /></label><label>Dispatch Date<input required type="date" /></label><label>Quantity<input required defaultValue={dispatch[3]} /></label><div className="modal-actions"><button type="button" className="secondary-button" onClick={onClose}>Cancel</button><button className="primary-button" type="submit">Save Update</button></div></form></div>;
}

function UserManagementPage() {
  const [selectedUser, setSelectedUser] = useState<string[] | null>(null);
  const [users, setUsers] = useState([
    ["U-0001", "Nimal Perera", "nimal.perera@pureteaagro.lk", "Factory Manager", "Active", "02 Oct 2026"],
    ["U-0002", "Sujani Fernando", "sujani.fernando@pureteaagro.lk", "Assistant Manager", "Active", "01 Oct 2026"],
    ["U-0003", "Kasun Jayasinghe", "kasun.j@pureteaagro.lk", "Estate Manager", "Active", "30 Sep 2026"],
    ["U-0004", "Wijaya Perera", "wijaya.p@pureteaagro.lk", "Factory Officer", "Active", "28 Sep 2026"],
    ["U-0005", "Saman Kumara", "saman.k@pureteaagro.lk", "Quality Officer", "Active", "25 Sep 2026"],
  ]);
  const [showForm, setShowForm] = useState(false);
  const [message, setMessage] = useState("");
  const updateUserStatus = (status: string) => {
    if (!selectedUser) return;
    setUsers((current) => current.map((user) => user[0] === selectedUser[0] ? [...user.slice(0, 4), status, user[5]] : user));
    setSelectedUser((current) => current ? [...current.slice(0, 4), status, current[5]] : current);
    setMessage(`${selectedUser[1]} is now ${status.toLowerCase()}.`);
  };
  return <section className="user-management-page feature-page">
    <SectionHeader title="User Management" subtitle="Manage system users and their access" />
    <div className="user-toolbar"><label><span>⌕</span><input placeholder="Search by name or email..." /></label><select defaultValue="all"><option value="all">All Roles</option><option>Factory Manager</option><option>Assistant Manager</option><option>Estate Manager</option></select><select defaultValue="all"><option value="all">All Status</option><option>Active</option><option>Inactive</option></select><button className="add-user-button" onClick={() => setShowForm(true)}>+ Add User</button></div>
    <div className="user-layout"><div className="user-table-panel"><div className="wide-table"><div className="user-row table-heading"><span>Name</span><span>Email Address</span><span>Role</span><span>Department</span><span>Status</span><span>Last Activity</span><span>Actions</span></div>{users.map((user) => <div className="user-row" key={user[0]}><span className="user-name-cell"><span className="mini-avatar">{user[1].split(" ").map((part) => part[0]).join("")}</span>{user[1]}</span><span>{user[2]}</span><span>{user[3]}</span><span>Factory Operations</span><span><b className={`user-status ${user[4].toLowerCase()}`}>{user[4]}</b></span><span>{user[5]}</span><button className="view-button" onClick={() => setSelectedUser(user)}>View</button></div>)}</div><p className="table-footer">Showing 1-5 of {users.length} <span>‹ &nbsp; 1 &nbsp; ›</span></p></div>{selectedUser && <UserDetails user={selectedUser} onClose={() => setSelectedUser(null)} onEdit={() => setShowForm(true)} onStatus={updateUserStatus} onPermission={() => setMessage(`Permissions updated for ${selectedUser[1]}.`)} />}</div>
    {showForm && <UserForm user={selectedUser} onClose={() => setShowForm(false)} onSaved={(user) => { setUsers((current) => selectedUser ? current.map((item) => item[0] === selectedUser[0] ? user : item) : [...current, user]); setSelectedUser(user); setShowForm(false); setMessage(`${user[1]} saved successfully.`); }} />}
    {message && <p className="action-feedback page-feedback">{message} <button onClick={() => setMessage("")}>×</button></p>}
  </section>;
}

function UserDetails({ user, onClose, onEdit, onStatus, onPermission }: { user: string[]; onClose: () => void; onEdit: () => void; onStatus: (status: string) => void; onPermission: () => void }) {
  const active = user[4] === "Active";
  return <aside className="feature-details user-details"><div className="approval-details-title"><h3>User Details</h3><button onClick={onClose}>×</button></div><div className="user-detail-profile"><span className="profile-avatar">{user[1].split(" ").map((part) => part[0]).join("")}</span><p><strong>{user[1]}</strong><small>{user[3]}</small></p><b className={`user-status ${user[4].toLowerCase()}`}>{user[4]}</b></div><dl><dt>User ID</dt><dd>{user[0]}</dd><dt>Email</dt><dd>{user[2]}</dd><dt>Department</dt><dd>Factory Operations</dd><dt>Last Activity</dt><dd>{user[5]}</dd></dl><h5>Permissions</h5><div className="permission-list"><span>✓ View dashboard</span><span>✓ Manage approvals</span><span>✓ View reports</span><span>✓ Manage batches</span></div><div className="detail-actions user-detail-actions"><button onClick={onEdit}>Edit User</button><button onClick={() => onStatus(active ? "Inactive" : "Active")}>{active ? "Deactivate" : "Activate"}</button><button onClick={onPermission}>Update Permissions</button></div></aside>;
}

function UserForm({ user, onClose, onSaved }: { user: string[] | null; onClose: () => void; onSaved: (user: string[]) => void }) {
  const [name, setName] = useState(user?.[1] || "");
  const [email, setEmail] = useState(user?.[2] || "");
  const [role, setRole] = useState(user?.[3] || "Factory Officer");
  return <div className="action-modal-backdrop"><form className="action-modal" onSubmit={(event) => { event.preventDefault(); onSaved([user?.[0] || `U-${Date.now().toString().slice(-4)}`, name, email, role, user?.[4] || "Active", user?.[5] || "23 Oct 2026"]); }}><button type="button" className="modal-close" onClick={onClose}>×</button><h2>{user ? "Edit User" : "Add User"}</h2><p>Enter user account details and access role.</p><label>Full Name<input required value={name} onChange={(event) => setName(event.target.value)} placeholder="Enter full name" /></label><label>Email Address<input required type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="Enter email address" /></label><label>Role<select value={role} onChange={(event) => setRole(event.target.value)}><option>Factory Manager</option><option>Assistant Manager</option><option>Estate Manager</option><option>Factory Officer</option><option>Quality Officer</option></select></label><div className="modal-actions"><button type="button" className="secondary-button" onClick={onClose}>Cancel</button><button className="primary-button" type="submit">Save User</button></div></form></div>;
}

function AuditLogsPage() {
  const [selectedLog, setSelectedLog] = useState<string[] | null>(null);
  const [message, setMessage] = useState("");
  const logs = [
    ["23 Oct 2026 · 10:42 AM", "U-0001", "Nimal Perera", "Approval", "Chemical Order Approved", "CH-0042", "Success"],
    ["23 Oct 2026 · 10:18 AM", "U-0002", "Sujani Fernando", "Batch Update", "Processing batch updated", "B-2026-004", "Success"],
    ["22 Oct 2026 · 04:35 PM", "U-0003", "Kasun Jayasinghe", "Dispatch", "Dispatch verified", "D-00045", "Success"],
    ["22 Oct 2026 · 03:10 PM", "U-0001", "Nimal Perera", "User Management", "User role updated", "U-0005", "Success"],
    ["22 Oct 2026 · 01:25 PM", "U-0004", "Wijaya Perera", "Login", "Failed login attempt", "—", "Failed"],
    ["21 Oct 2026 · 11:40 AM", "U-0005", "Saman Kumara", "Compliance", "Compliance record reviewed", "COL-000124", "Success"],
    ["21 Oct 2026 · 09:05 AM", "U-0001", "Nimal Perera", "Collection", "Green leaf record added", "COL-000125", "Success"],
  ];
  return <section className="audit-page feature-page">
    <SectionHeader title="Audit Logs" subtitle="Track system activities and changes" />
    <div className="audit-toolbar"><label><span>⌕</span><input placeholder="Search activity..." /></label><input type="date" defaultValue="2026-10-01" /><span className="date-separator">to</span><input type="date" defaultValue="2026-10-23" /><select defaultValue="all"><option value="all">All Actions</option><option>Approval</option><option>Batch Update</option><option>Dispatch</option></select><select defaultValue="all-users"><option value="all-users">All Users</option><option>Nimal Perera</option><option>Sujani Fernando</option></select><button className="export-button" onClick={() => window.print()}>⇩ Export</button></div>
    <div className="audit-layout"><div className="audit-table-panel"><div className="wide-table"><div className="audit-row table-heading"><span>Timestamp</span><span>User ID</span><span>Full Name</span><span>Action Type</span><span>Description</span><span>Record ID</span><span>Status</span><span>View</span></div>{logs.map((log) => <div className="audit-row" key={`${log[0]}-${log[1]}-${log[5]}`}><span>{log[0]}</span><span>{log[1]}</span><span>{log[2]}</span><span>{log[3]}</span><span>{log[4]}</span><span>{log[5]}</span><span><b className={`log-status ${log[6].toLowerCase()}`}>{log[6]}</b></span><button className="view-button" onClick={() => setSelectedLog(log)}>View</button></div>)}</div><p className="table-footer">Showing 1-7 of 32 <span><button onClick={() => setMessage("Already on the first page.")}>‹</button> 1 <button onClick={() => setMessage("Next audit log page selected.")}>2</button><button onClick={() => setMessage("Next audit log page selected.")}>3</button><button onClick={() => setMessage("Next audit log page selected.")}>›</button></span></p></div>{selectedLog && <AuditDetails log={selectedLog} onClose={() => setSelectedLog(null)} onExport={() => window.print()} onRelated={() => setMessage(`Opening related record ${selectedLog[5]}.`)} />}</div>
    {message && <p className="action-feedback page-feedback">{message} <button onClick={() => setMessage("")}>×</button></p>}
  </section>;
}

function AuditDetails({ log, onClose, onExport, onRelated }: { log: string[]; onClose: () => void; onExport: () => void; onRelated: () => void }) {
  return <aside className="feature-details audit-details"><div className="approval-details-title"><h3>Log Details</h3><button onClick={onClose}>×</button></div><span className={`detail-status ${log[6] === "Failed" ? "alert-status" : "received-status"}`}>{log[6]}</span><h4>{log[3]}</h4><p className="details-date">{log[0]}</p><div className="detail-divider" /><dl><dt>User ID</dt><dd>{log[1]}</dd><dt>User Name</dt><dd>{log[2]}</dd><dt>Action Type</dt><dd>{log[3]}</dd><dt>Record ID</dt><dd>{log[5]}</dd></dl><h5>Activity Description</h5><div className="guidance-box">{log[4]}</div><h5>Audit Metadata</h5><dl><dt>IP Address</dt><dd>192.168.1.24</dd><dt>Browser</dt><dd>Chrome / Windows</dd><dt>Location</dt><dd>Thalawakele, Sri Lanka</dd></dl><div className="detail-actions audit-actions"><button onClick={onRelated}>View Related Record</button><button onClick={onExport}>Export Log</button></div></aside>;
}

function ReportsPage() {
  const [selectedReport, setSelectedReport] = useState<string[] | null>(null);
  const [message, setMessage] = useState("");
  const reports = [
    ["Green Leaf Collection Report", "Collection records and quality summary", "Collection", "01 Oct 2026"],
    ["Tea Batch Traceability Report", "Complete batch journey from leaf to finished tea", "Traceability", "02 Oct 2026"],
    ["Production and Grades Report", "Production output and grade distribution", "Production", "02 Oct 2026"],
    ["Dispatch Report", "Dispatch history and destination summary", "Dispatch", "03 Oct 2026"],
    ["Agrochemical Compliance Report", "PHI compliance and chemical application records", "Compliance", "02 Oct 2026"],
    ["Audit Log Summary", "System activity and change history", "Audit", "23 Oct 2026"],
  ];
  const recent = [["RPT-00124", "Green Leaf Collection", "02 Oct 2026", "PDF"], ["RPT-00123", "Production & Grades", "02 Oct 2026", "PDF"], ["RPT-00122", "Compliance Summary", "01 Oct 2026", "PDF"]];
  return <section className="reports-page feature-page">
    <SectionHeader title="Reports & Certificates" subtitle="View and export reports and certificates" />
    <div className="reports-toolbar"><label><span>⌕</span><input placeholder="Search reports..." /></label><select defaultValue="all"><option value="all">All Report Types</option><option>Collection</option><option>Production</option><option>Compliance</option></select><input type="date" defaultValue="2026-10-01" /><input type="date" defaultValue="2026-10-23" /><button onClick={() => setMessage("Report filters applied.")}>Search</button></div>
    <div className="report-card-grid">{reports.map((report) => <article className="report-card" key={report[0]}><span className="report-icon">{report[2] === "Compliance" ? <ShieldCheck size={20} /> : report[2] === "Production" ? <Factory size={20} /> : <ClipboardList size={20} />}</span><h3>{report[0]}</h3><p>{report[1]}</p><small>Generated: {report[3]}</small><div><button onClick={() => setSelectedReport(report)}>View Report <ArrowRight size={11} /></button><button onClick={() => window.print()}>Export PDF</button></div></article>)}</div>
    <div className="recent-reports-panel"><div className="panel-title"><h2>Recent Reports</h2><button onClick={() => setMessage("All recent reports selected.")}>View All <ArrowRight size={12} /></button></div><div className="recent-report-row table-heading"><span>Report ID</span><span>Report Name</span><span>Generated Date</span><span>Format</span><span>Action</span></div>{recent.map((item) => <div className="recent-report-row" key={item[0]}><span>{item[0]}</span><span>{item[1]}</span><span>{item[2]}</span><span><b className="pdf-pill">{item[3]}</b></span><button onClick={() => setMessage(`${item[1]} opened.`)}>View</button></div>)}</div>
    {selectedReport && <ReportDetails report={selectedReport} onClose={() => setSelectedReport(null)} onExport={() => window.print()} onGenerate={() => setMessage(`${selectedReport[0]} generated successfully.`)} />}
    {message && <p className="action-feedback page-feedback">{message} <button onClick={() => setMessage("")}>×</button></p>}
  </section>;
}

function ReportDetails({ report, onClose, onExport, onGenerate }: { report: string[]; onClose: () => void; onExport: () => void; onGenerate: () => void }) {
  return <aside className="feature-details report-details"><div className="approval-details-title"><h3>Report Details</h3><button onClick={onClose}>×</button></div><span className="detail-status received-status">Ready</span><h4>{report[0]}</h4><p className="details-date">Generated {report[3]}</p><div className="detail-divider" /><dl><dt>Report Type</dt><dd>{report[2]}</dd><dt>Generated By</dt><dd>Kamal Perera</dd><dt>Format</dt><dd>PDF</dd><dt>Records Included</dt><dd>245 records</dd></dl><h5>Report Summary</h5><div className="guidance-box">{report[1]}. This report contains the latest verified factory data and can be downloaded for sharing or compliance records.</div><div className="detail-actions report-actions"><button onClick={onGenerate}>Generate Report</button><button onClick={onExport}>Export PDF</button></div></aside>;
}

function DashboardStat({ icon, title, value, tone, onView }: { icon: React.ReactNode; title: string; value: string; tone: "green" | "orange"; onView?: () => void }) {
  return <article className="dashboard-stat"><span className={`stat-icon ${tone}`}>{icon}</span><div><h3>{title}</h3><strong>{value}</strong></div><button onClick={onView}>View <ArrowRight size={11} /></button></article>;
}

function Activity({ icon, text, date }: { icon: React.ReactNode; text: string; date: string }) {
  return <div className="activity-item"><span>{icon}</span><p>{text}<small>{date}</small></p></div>;
}

function Field({ label, value, onChange, placeholder, icon, type = "text", className = "", required = true }: { label: string; value: string; onChange: (value: string) => void; placeholder: string; icon: React.ReactNode; type?: string; className?: string; required?: boolean }) {
  return <label className={`registration-field ${className}`}><span>{icon}</span><span className="field-content"><strong>{label}{required && <i> *</i>}</strong><input required={required} type={type} value={value} onChange={(event) => onChange(event.target.value)} placeholder={placeholder} /></span></label>;
}

function SelectField({ label, value, onChange, options }: { label: string; value: string; onChange: (value: string) => void; options: string[] }) {
  return <label className="registration-field"><span><ChevronDown size={16} /></span><span className="field-content"><strong>{label} <i>*</i></strong><select required value={value} onChange={(event) => onChange(event.target.value)}><option value="">Select {label}</option>{options.map((option) => <option key={option}>{option}</option>)}</select></span></label>;
}

function PasswordField({ label, value, onChange, visible, onToggle }: { label: string; value: string; onChange: (value: string) => void; visible: boolean; onToggle: () => void }) {
  return <label className="registration-field password-field"><span><LockKeyhole size={16} /></span><span className="field-content"><strong>{label} <i>*</i></strong><input required minLength={8} type={visible ? "text" : "password"} value={value} onChange={(event) => onChange(event.target.value)} placeholder={`Enter ${label.toLowerCase()}`} /></span><button type="button" onClick={onToggle} aria-label={visible ? "Hide password" : "Show password"}>{visible ? <EyeOff size={16} /> : <Eye size={16} />}</button></label>;
}

function ReviewGroup({ title, values }: { title: string; values: string[][] }) {
  return <div className="review-group"><h4>{title}</h4>{values.map(([label, value]) => <p key={label}><span>{label}</span><strong>{value || "—"}</strong></p>)}</div>;
}

export default App;
