// -------------MODE DARK ---------------
const themeToggle = document.querySelector(".theme-toggle");

const themes = ["violet", "noir", "bleu", "clair"];
const themeLabels = {
  violet: "Violet",
  noir: "Noir",
  bleu: "Bleu nuit",
  clair: "Clair",
};
let currentIndex = 0;

themeToggle.addEventListener("click", () => {
  const switchTheme = () => {
    currentIndex = (currentIndex + 1) % themes.length;
    const current = themes[currentIndex];
    const next = themes[(currentIndex + 1) % themes.length];

    document.body.dataset.theme = current;
    themeToggle.setAttribute(
      "aria-label",
      `Thème actuel : ${themeLabels[current]}. Passer au thème ${themeLabels[next]}`,
    );
  };

  const reduceMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)",
  ).matches;

  if (!document.startViewTransition || reduceMotion) {
    switchTheme();
    return;
  }

  const rect = themeToggle.getBoundingClientRect();
  const x = rect.left + rect.width / 2;
  const y = rect.top + rect.height / 2;
  const radius = Math.hypot(
    Math.max(x, window.innerWidth - x),
    Math.max(y, window.innerHeight - y),
  );

  const transition = document.startViewTransition(switchTheme);

  transition.ready.then(() => {
    document.documentElement.animate(
      {
        clipPath: [
          `circle(0px at ${x}px ${y}px)`,
          `circle(${radius}px at ${x}px ${y}px)`,
        ],
      },
      {
        duration: 600,
        easing: "ease-in-out",
        pseudoElement: "::view-transition-new(root)",
      },
    );
  });
});

// ----------- FOND ETOILES --------------
{
  // ---------- 1. Préparer le canvas ----------
  const canvas = document.getElementById("ciel");
  const ctx = canvas.getContext("2d"); // "ctx" = l'outil qui sert à dessiner

  // Le canvas doit avoir la taille de la fenêtre.
  // devicePixelRatio évite un rendu flou sur les écrans haute résolution.
  function redimensionner() {
    const dpr = window.devicePixelRatio || 1;
    canvas.width = window.innerWidth * dpr;
    canvas.height = window.innerHeight * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  redimensionner();
  window.addEventListener("resize", redimensionner);

  // ---------- 2. Réglages (modifie-les pour tester) ----------
  const CONFIG = {
    maxEtoiles: 4, // nombre max d'étoiles visibles en même temps
    apparitionsParSeconde: 0.8,
    vitesseMin: 250, // en pixels par seconde
    vitesseMax: 450,
    longueurMin: 80, // longueur de la traînée en pixels
    longueurMax: 160,
    angle: (Math.PI * 3) / 4, // 135° : vers le bas et vers la gauche
  };

  const etoiles = []; // la liste des étoiles en train de tomber

  // Petit utilitaire : nombre aléatoire entre min et max
  const hasard = (min, max) => min + Math.random() * (max - min);

  // ---------- 3. Créer une étoile ----------
  function creerEtoile() {
    const vitesse = hasard(CONFIG.vitesseMin, CONFIG.vitesseMax);
    return {
      // position de départ : plutôt en haut et à droite de l'écran
      x: hasard(window.innerWidth * 0.2, window.innerWidth * 1.1),
      y: hasard(-50, window.innerHeight * 0.6),
      // la vitesse est découpée en horizontal (vx) et vertical (vy) avec cos/sin
      vx: Math.cos(CONFIG.angle) * vitesse,
      vy: Math.sin(CONFIG.angle) * vitesse,
      longueur: hasard(CONFIG.longueurMin, CONFIG.longueurMax),
      age: 0, // depuis combien de secondes elle existe
      duree: hasard(1.2, 2.2), // combien de secondes elle vivra
    };
  }

  // ---------- 4. Dessiner une étoile ----------
  function dessinerEtoile(e, couleur) {
    // Progression de 0 (naissance) à 1 (mort).
    // sin(π × t) monte de 0 à 1 puis redescend à 0 : apparition puis disparition en douceur.
    const t = e.age / e.duree;
    const opacite = Math.sin(Math.PI * t);

    // Direction du mouvement (vecteur de longueur 1)
    const norme = Math.hypot(e.vx, e.vy);
    const dx = e.vx / norme;
    const dy = e.vy / norme;

    // La queue est derrière la tête, dans le sens inverse du mouvement
    const queueX = e.x - dx * e.longueur;
    const queueY = e.y - dy * e.longueur;

    // La traînée : un dégradé de la couleur du thème (tête) vers le transparent (queue)
    const degrade = ctx.createLinearGradient(e.x, e.y, queueX, queueY);
    degrade.addColorStop(0, `rgba(${couleur}, ${opacite})`);
    degrade.addColorStop(1, `rgba(${couleur}, 0)`);

    ctx.strokeStyle = degrade;
    ctx.lineWidth = 1.2;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(e.x, e.y);
    ctx.lineTo(queueX, queueY);
    ctx.stroke();

    // La tête qui scintille : une petite croix "+"
    const r = 6;
    ctx.strokeStyle = `rgba(${couleur}, ${opacite})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(e.x - r, e.y);
    ctx.lineTo(e.x + r, e.y); // trait horizontal
    ctx.moveTo(e.x, e.y - r);
    ctx.lineTo(e.x, e.y + r); // trait vertical
    ctx.stroke();

    // ... avec un point lumineux au centre (shadowBlur = effet de halo)
    ctx.fillStyle = `rgba(${couleur}, ${opacite})`;
    ctx.shadowColor = `rgb(${couleur})`;
    ctx.shadowBlur = 8;
    ctx.beginPath();
    ctx.arc(e.x, e.y, 1.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0; // on remet à zéro pour ne pas affecter le reste
  }

  // ---------- 5. La boucle d'animation ----------
  let dernierTemps = performance.now();

  function boucle(maintenant) {
    // dt = temps écoulé depuis l'image précédente, en secondes.
    // Grâce à lui, la vitesse est la même sur un écran 60 Hz ou 144 Hz.
    // Le Math.min évite un "saut" si l'onglet était en arrière-plan.
    const dt = Math.min((maintenant - dernierTemps) / 1000, 0.05);
    dernierTemps = maintenant;

    // On efface tout, puis on redessine (c'est comme ça qu'on anime un canvas)
    ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);

    // Couleur des étoiles du thème actuel, lue dans la variable CSS --star-color
    const couleur = getComputedStyle(document.body)
      .getPropertyValue("--star-color")
      .trim();

    // Faire apparaître une nouvelle étoile de temps en temps
    if (
      etoiles.length < CONFIG.maxEtoiles &&
      Math.random() < CONFIG.apparitionsParSeconde * dt
    ) {
      etoiles.push(creerEtoile());
    }

    // Mettre à jour et dessiner chaque étoile.
    // On parcourt la liste à l'envers pour pouvoir supprimer sans sauter d'élément.
    for (let i = etoiles.length - 1; i >= 0; i--) {
      const e = etoiles[i];
      e.age += dt;
      e.x += e.vx * dt;
      e.y += e.vy * dt;

      if (e.age >= e.duree) {
        etoiles.splice(i, 1); // l'étoile a fini sa vie : on la retire
        continue;
      }
      dessinerEtoile(e, couleur);
    }

    requestAnimationFrame(boucle); // demande au navigateur l'image suivante
  }

  // Accessibilité : si l'utilisateur a demandé à réduire les animations
  // dans son système, on ne lance pas l'animation.
  const reduireAnimations = window.matchMedia(
    "(prefers-reduced-motion: reduce)",
  ).matches;
  if (!reduireAnimations) {
    requestAnimationFrame(boucle);
  }
}

// ----------- HORLOGE --------------
{
  const horloge = document.getElementById("horloge");

  // Format "HH:MM:SS" à l'heure de Paris, quel que soit le pays du visiteur
  const formatHeure = new Intl.DateTimeFormat("fr-FR", {
    timeZone: "Europe/Paris",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });

  function mettreAJourHorloge() {
    const heure = formatHeure.format(new Date());
    horloge.textContent = heure;
    horloge.dateTime = heure;

    // On attend pile le début de la seconde suivante
    setTimeout(mettreAJourHorloge, 1000 - (Date.now() % 1000));
  }

  mettreAJourHorloge();
}
