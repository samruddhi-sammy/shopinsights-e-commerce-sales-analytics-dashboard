/*
  Phase 1 uses only a small amount of JavaScript:
  1. Open and close the navigation on small screens.
  2. Demonstrate the contact form without sending data anywhere.
  3. Highlight the navigation link for the section in view.
*/

const menuButton = document.querySelector(".menu-toggle");
const navigation = document.querySelector(".nav-links");
const navigationLinks = document.querySelectorAll(".nav-links a");

menuButton.addEventListener("click", () => {
  const menuIsOpen = navigation.classList.toggle("open");

  menuButton.classList.toggle("open", menuIsOpen);
  menuButton.setAttribute("aria-expanded", String(menuIsOpen));
  menuButton.setAttribute(
    "aria-label",
    menuIsOpen ? "Close navigation menu" : "Open navigation menu"
  );
});

// Close the mobile menu after a visitor chooses a section.
navigationLinks.forEach((link) => {
  link.addEventListener("click", () => {
    navigation.classList.remove("open");
    menuButton.classList.remove("open");
    menuButton.setAttribute("aria-expanded", "false");
    menuButton.setAttribute("aria-label", "Open navigation menu");
  });
});

const contactForm = document.querySelector("#contact-form");
const formMessage = document.querySelector("#form-message");

contactForm.addEventListener("submit", (event) => {
  // preventDefault keeps this Phase 1 form entirely in the browser.
  event.preventDefault();
  formMessage.textContent =
    "Thanks! This demo form is ready for backend connection in a future phase.";
  formMessage.classList.add("visible");
  contactForm.reset();
});

// IntersectionObserver efficiently detects which page section is visible.
const observedSections = document.querySelectorAll("header[id], main section[id]");

const sectionObserver = new IntersectionObserver(
  (entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;

      navigationLinks.forEach((link) => {
        const pointsToSection = link.getAttribute("href") === `#${entry.target.id}`;
        link.classList.toggle("active", pointsToSection);
      });
    });
  },
  { rootMargin: "-35% 0px -55% 0px" }
);

observedSections.forEach((section) => sectionObserver.observe(section));
