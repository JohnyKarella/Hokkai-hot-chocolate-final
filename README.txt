HOKKAI Chocolat — Hot Chocolate website (v3.0, Dec 2026)
=====================================================
Open index.html through a local server (e.g. VS Code "Live Server") or host the folder.
It also opens by double-clicking index.html.

New in v3.0  (all new styles are in assets/css/v3.css, loaded last)
  - Menu: About · Enquiry · LOGO · Find Us · [Checkout] + the Ice Cream button. "Products" removed.
    Phones / tablets: Ice Cream button · About icon · LOGO · Find Us icon · hamburger.
  - New logo in the header, loader and footer (assets/img/brand).
  - Light cream + chocolate colours everywhere except the hero and the dark chocolate footer.
  - Enquiry choices: Hot Chocolate, Gifting, B2B and Something else, as on the Ice Cream site (index.html + assets/js/enquiry.js).
  - The process: new film, 413 frames at 1600 x 900. The original clip repeats frames and has two hard cuts;
    the in-between frames were rebuilt and the cuts became slow zoom dissolves, so scrolling is even.
    Frames: assets/video-frames/choc (wide) + choc_m (upright phones).
    Slower / faster: change ".pz { height: 820svh }" in v3.css.
  - Take home: new transparent product photos, no prices. Prices stay as data-price because Checkout needs them.
  - Occasions: "stir the cup" (assets/js/occasions.js).

Photo sources (Unsplash, free licence) — https://unsplash.com/photos/<id>
  Take home:  signature NtmNhrdfs-o · dark MjZq7A2RJxQ · velvet XFSmKLYvCYc · cream Yjap_rAjifE
              marshmallow Jmo7NgH0Q10 · cinnamon DmD2jJ5A1JM · cookie 3w2AuRZeeSU
  Occasions:  1 1JKQ3PmKfJg · 2 X2gM-SIufpU · 3 Gl695fYRRH8 · empty cup oJ9CgpidOco

Page flow
  1. Hero (unchanged)   2. Single Origin   3. The process   4. Take home   5. Occasions   6. Footer / Find Us

HOW TO EDIT — everything is in index.html
  Every text, price, picture and link is in index.html; the JS files hold no content.
  Search for these comments:
    CONTACT          phone, e-mail, opening hours (used everywhere)
    1. HERO          2. ABOUT          THE STEPS (process)
    THE PRODUCTS     one <article> per product: copy a block to add, delete to remove
    THE OCCASIONS    one <article> per occasion
    6. FOOTER        ENQUIRY choices: <label class="chip">
    Checkout         delivery fee, free-delivery limit, order message: <aside id="checkout">
  Pictures: put the new file in assets/img and change the name in src="…".
