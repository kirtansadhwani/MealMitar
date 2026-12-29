import { useState } from "react";

function AvatarWithFallback({ src, alt, initials, size = 130 }) {
  const [failed, setFailed] = useState(false);

  return (
    <div
      className="rounded-circle overflow-hidden d-inline-flex align-items-center justify-content-center flex-shrink-0 shadow-sm"
      style={{
        width: size,
        height: size,
        border: "3px solid var(--mm-primary)",
        background: "linear-gradient(135deg, #1b6b4a 0%, #0f3f2b 100%)",
        color: "#ffffff",
      }}
    >
      {!failed && src ? (
        <img
          src={src}
          alt={alt}
          onError={() => setFailed(true)}
          style={{ width: "100%", height: "100%", objectFit: "cover" }}
        />
      ) : (
        <span
          className="mm-heading fw-bold"
          style={{ fontSize: size * 0.34, letterSpacing: "0.04em" }}
          aria-label={alt}
        >
          {initials}
        </span>
      )}
    </div>
  );
}

const CORE_TEAM = [
  {
    name: "Kirtan Sadhwani",
    initials: "KS",
    photo: "/assets/team/kirtan.png",
    roleBadge: "Creator • Full-Stack Developer, Graphic Designer & UI/UX Lead",
    academicInfo: "BSCS Final Year Student — SZABIST University, Hyderabad Campus",
    contributions:
      "Frontend architecture in React.js & Bootstrap 5, UI/UX design & visual branding, interactive proximity map integration, Python/Flask API connectivity, and community partner onboarding in Hyderabad.",
    skills: ["React.js", "Python / Flask", "UI/UX Design", " Graphic Designing"],
    links: {
      linkedin: "https://www.linkedin.com/in/kirtan-sadhwani-81a2ba26a/",
      github: "https://github.com",
      email: "mailto:kirtansadhwani21@gmail.com",
      Instagram : "https://www.instagram.com/kirtansadhwani?knvt=MTVvYTY1a3ZicHh3Yw==",
    },
  },
  {
    name: "Darshana Bai",
    initials: "DB",
    photo: "/assets/team/darshana.jpg",
    roleBadge: "Co-Creator & System Architecture Lead",
    academicInfo: "BSCS Final Year Student — SZABIST University, Hyderabad Campus",
    contributions:
      "System requirements specification (SRS) & verification workflow logic, and automated quality assurance testing.",
    skills: ["System Architecture", "SRS & QA"],
    links: {
      linkedin: "https://linkedin.com",
      github: "https://github.com",
      email: "mailto:darshanahassani@gmail.com",
      Instagram : " ",
    },
  },
];

export default function TeamPage() {
  return (
    <div className="container py-4 py-lg-5">
      {/* 1. Compact Emerald Hero & Academic Context Banner */}
      <section className="mm-hero p-4 p-lg-5 mb-5 text-center shadow-sm">
        <span className="badge bg- bg-opacity-20 text-white rounded-pill px-3 py-2 mb-3">
          <i className="bi bi-mortarboard-fill text-warning me-2" />
          SZABIST University, Hyderabad Campus &bull; BSCS Final Year Project
        </span>
        <h1 className="display-5 fw-bold mb-3">Meet the Minds Behind MealMitar</h1>
        <p className="lead text-white text-opacity-90 mx-auto mb-0" style={{ maxWidth: 740 }}>
          Our mission is to eliminate avoidable food waste across Hyderabad by connecting surplus
          meals from community kitchens, temples, gurdwaras, and local donors directly to deserving
          families and verified welfare shelters.
        </p>
      </section>

      {/* 2. Project Supervisor Spotlight Section (Top Featured Card) */}
      <section className="mb-5">
        <div className="text-center mb-3">
          <span className="badge mm-badge-normal rounded-pill px-3 py-1 mb-2">
            Faculty Mentorship
          </span>
          <h2 className="fw-bold mb-0">Project Supervision &amp; Academic Mentorship</h2>
        </div>

        <div className="row justify-content-center">
          <div className="col-lg-9">
            <div
              className="mm-card mm-team-card p-4 p-md-5"
              style={{ border: "2px solid var(--mm-primary)" }}
            >
              <div className="d-flex flex-column flex-md-row align-items-center gap-4 text-center text-md-start">
                <AvatarWithFallback
                  src="/assets/team/supervisor.jpg"
                  alt="Ma'am Saima Jatoi — FYP Supervisor"
                  initials="SJ"
                  size={140}
                />
                <div className="flex-grow-1">
                  <div className="d-flex flex-wrap justify-content-center justify-content-md-start align-items-center gap-2 mb-2">
                    <span
                      className="badge rounded-pill px-3 py-1 fw-bold"
                      style={{ backgroundColor: "var(--mm-saffron)", color: "#1e293b" }}
                    >
                      <i className="bi bi-award-fill me-1" />
                      Academic Mentor
                    </span>
                    <span className="badge mm-badge-normal rounded-pill px-3 py-1">
                      FYP Supervisor
                    </span>
                  </div>
                  <h3 className="fw-bold mb-1">Ma&apos;am Saima Jatoi</h3>
                  <div className="fw-semibold text-success small mb-1">
                    Final Year Project (FYP) Supervisor
                  </div>
                  <div className="small text-muted mb-3">
                    <i className="bi bi-building me-1" />
                    Department of Computer Science, SZABIST University, Hyderabad Campus
                  </div>
                  <p className="small text-muted mb-0">
                    Providing academic direction, software engineering mentorship, SRS validation,
                    and community-impact evaluation for the MealMitar surplus food redistribution
                    system.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
      {/* 2. Project Supervisor Spotlight Section (Top Featured Card) */}
      <section className="mb-5">
        <div className="row justify-content-center">
          <div className="col-lg-9">
            <div
              className="mm-card mm-team-card p-4 p-md-5"
              style={{ border: "2px solid var(--mm-primary)" }}
            >
              <div className="d-flex flex-column flex-md-row align-items-center gap-4 text-center text-md-start">
                <AvatarWithFallback
                  src="/assets/team/supervisor.jpg"
                  alt="Sir Humair Bughio — FYP Supervisor"
                  initials="HB"
                  size={140}
                />
                <div className="flex-grow-1">
                  <div className="d-flex flex-wrap justify-content-center justify-content-md-start align-items-center gap-2 mb-2">
                    <span
                      className="badge rounded-pill px-3 py-1 fw-bold"
                      style={{ backgroundColor: "var(--mm-saffron)", color: "#1e293b" }}
                    >
                      <i className="bi bi-award-fill me-1" />
                      Department Mentor
                    </span>
                    <span className="badge mm-badge-normal rounded-pill px-3 py-1">
                      Head FYP Supervisor
                    </span>
                  </div>
                  <h3 className="fw-bold mb-1">Sir Humair Bughio</h3>
                  <div className="fw-semibold text-success small mb-1">
                    Final Year Project (FYP) Supervisor
                  </div>
                  <div className="small text-muted mb-3">
                    <i className="bi bi-building me-1" />
                    Program Manager of Computer Science Department, SZABIST University, Hyderabad Campus
                  </div>
                  <p className="small text-muted mb-0">
                    Providing Academic Direction, Programming Mentorship.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3. Core Development Team Section (2-Column Balanced Grid) */}
      <section className="mb-5">
        <div className="text-center mb-4">
          <span className="badge mm-badge-saffron rounded-pill px-3 py-1 mb-2">
            BSCS Final Year Creators
          </span>
          <h2 className="fw-bold mb-0">Core Development Team</h2>
        </div>

        <div className="row g-4">
          {CORE_TEAM.map((member) => (
            <div className="col-lg-6" key={member.name}>
              <div className="mm-card mm-team-card p-4 p-md-5 h-100 d-flex flex-column">
                <div className="d-flex flex-column flex-sm-row align-items-center gap-4 mb-3 text-center text-sm-start">
                  <AvatarWithFallback
                    src={member.photo}
                    alt={member.name}
                    initials={member.initials}
                    size={130}
                  />
                  <div>
                    <span className="badge mm-badge-normal rounded-pill px-3 py-1 mb-2">
                      {member.roleBadge}
                    </span>
                    <h3 className="fw-bold mb-1">{member.name}</h3>
                    <div className="small text-muted">{member.academicInfo}</div>
                  </div>
                </div>

                <p className="small text-muted mb-3 flex-grow-1">{member.contributions}</p>

                {/* Skill Tags */}
                <div className="d-flex flex-wrap gap-2 mb-4">
                  {member.skills.map((skill) => (
                    <span
                      key={skill}
                      className="badge rounded-pill px-3 py-2 fw-semibold"
                      style={{
                        backgroundColor: "var(--mm-primary-soft)",
                        color: "var(--mm-primary)",
                      }}
                    >
                      {skill}
                    </span>
                  ))}
                </div>

                {/* Social & Contact Icon Links */}
                <div className="pt-3 border-top d-flex align-items-center justify-content-between">
                  <span className="small text-muted fw-semibold">Connect</span>
                  <div className="d-flex gap-2">
                    <a
                      href={member.links.linkedin}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`${member.name} LinkedIn`}
                      className="btn btn-sm btn-outline-secondary rounded-circle d-inline-flex align-items-center justify-content-center"
                      style={{ width: 36, height: 36 }}
                    >
                      <i className="bi bi-linkedin" />
                    </a>
                    <a
                      href={member.links.Instagram}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`${member.name} instagram`}
                      className="btn btn-sm btn-outline-secondary rounded-circle d-inline-flex align-items-center justify-content-center"
                      style={{ width: 36, height: 36 }}
                    >
                      <i className="bi bi-instagram" />
                    </a>
                    <a
                      href={member.links.github}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`${member.name} GitHub`}
                      className="btn btn-sm btn-outline-secondary rounded-circle d-inline-flex align-items-center justify-content-center"
                      style={{ width: 36, height: 36 }}
                    >
                      <i className="bi bi-github" />
                    </a>
                    <a
                      href={member.links.email}
                      aria-label={`Email ${member.name}`}
                      className="btn btn-sm btn-mm-outline rounded-circle d-inline-flex align-items-center justify-content-center"
                      style={{ width: 36, height: 36 }}
                    >
                      <i className="bi bi-envelope-fill" />
                    </a>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 4. Project Vision & Academic Pillars Strip */}
      <section className="mm-warm-band p-4">
        <div className="row g-3 text-center text-md-start align-items-center">
          <div className="col-md-4 d-flex flex-column flex-md-row align-items-center gap-3">
            <span
              className="rounded-3 d-inline-flex align-items-center justify-content-center flex-shrink-0"
              style={{
                width: 46,
                height: 46,
                backgroundColor: "var(--mm-primary-tint)",
                color: "var(--mm-primary)",
              }}
            >
              <i className="bi bi-mortarboard-fill fs-4" />
            </span>
            <div>
              <div className="fw-bold small">Built at SZABIST Hyderabad</div>
              <div className="text-muted" style={{ fontSize: "0.8rem" }}>
                Department of Computer Science FYP
              </div>
            </div>
          </div>

          <div className="col-md-4 d-flex flex-column flex-md-row align-items-center gap-3">
            <span
              className="rounded-3 d-inline-flex align-items-center justify-content-center flex-shrink-0"
              style={{
                width: 46,
                height: 46,
                backgroundColor: "var(--mm-saffron-soft)",
                color: "var(--mm-saffron-hover)",
              }}
            >
              <i className="bi bi-globe2 fs-4" />
            </span>
            <div>
              <div className="fw-bold small">Aligned with UN SDGs</div>
              <div className="text-muted" style={{ fontSize: "0.8rem" }}>
                SDG 2 (Zero Hunger) &amp; SDG 12 (Responsible Consumption)
              </div>
            </div>
          </div>

          <div className="col-md-4 d-flex flex-column flex-md-row align-items-center gap-3">
            <span
              className="rounded-3 d-inline-flex align-items-center justify-content-center flex-shrink-0"
              style={{
                width: 46,
                height: 46,
                backgroundColor: "var(--mm-info-soft)",
                color: "var(--mm-info)",
              }}
            >
              <i className="bi bi-stack fs-4" />
            </span>
            <div>
              <div className="fw-bold small">Modern Three-Tier Stack</div>
              <div className="text-muted" style={{ fontSize: "0.8rem" }}>
                Powered by React, Flask, MySQL &amp; OpenStreetMap / Leaflet
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
