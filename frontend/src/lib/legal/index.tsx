import { commissions } from './commissions';
import { TBC, Table, type Policy } from './parts';
import { protect } from './protect';
import { refunds } from './refunds';
import { selling } from './selling';

/**
 * Policy pages, from docs/Studiolane-UI-screens-and-policies.pdf and, for everything about money,
 * docs/Tulio-monetization-and-transaction-policy.pdf. Items still marked <TBC> are open decisions the
 * owner must fill in before launch (legal name, jurisdiction, contact emails).
 */
export const LEGAL: Record<string, Policy> = {
  terms: {
    title: 'Terms of use',
    summary: 'The basic rules for using Tulio.',
    body: (
      <>
        <p>
          By creating an account you agree to these terms. Tulio is a venue: artists and buyers make their own sales and commission agreements with each other, and we provide the
          tools, payment handling and dispute process around them.
        </p>
        <ul>
          <li>
            <b>Eligibility:</b> you must be at least 13 to create an account, and at least 18 to sell, buy or commission.
          </li>
          <li>
            <b>Your account:</b> one person, one account. Give accurate details, keep access to your email or Google account safe, and you are responsible for activity under your account.
          </li>
          <li>
            <b>Acceptable use:</b> no illegal items, harassment, spam, fake likes or reviews, scraping, or attempts to break the service.
          </li>
          <li>
            <b>Keep deals on Tulio:</b> you may not move a purchase or commission off Tulio. Deals made elsewhere are at your own risk, and trying repeatedly leads to a warning, a suspension or a ban.
          </li>
          <li>
            <b>Your keys:</b> you look after the keys to your digital originals. We don’t have them and can’t bring them back.
          </li>
          <li>
            <b>Suspension:</b> we may suspend or close accounts that break these terms or the community guidelines. You can close your own account at any time in Settings.
          </li>
          <li>
            <b>Changes:</b> we will give 30 days' notice by email and in the app before material changes take effect.
          </li>
          <li>
            <b>Liability and law:</b> the service is provided as is, to the extent the law allows. These terms are governed by the law of <TBC>[jurisdiction]</TBC>, and disputes go to the
            courts of <TBC>[jurisdiction]</TBC>.
          </li>
        </ul>
      </>
    ),
  },
  licensing: {
    title: 'Content ownership and licensing',
    summary: 'You keep your copyright. Here is what buyers get.',
    body: (
      <>
        <p>Artists keep the copyright in everything they upload. Posting or selling work here never transfers the copyright.</p>
        <h2>What you give Tulio</h2>
        <p>
          A non-exclusive, worldwide, royalty-free licence to host, resize, display and promote your work inside the app. It lasts while the work is posted, plus a short period for backups.
          We do not use uploaded art to train generative AI models, and we do not license it to others for that purpose.
        </p>
        <h2>Your original files</h2>
        <p>
          When you add a picture, your browser makes a copy of at most 2000 px (1200 px for digital work) and sends us only that. Your original stays on your device.
        </p>
        <p>
          For digital work you also add the original. It is <b>locked on your device before it is stored</b>. We keep only a fingerprint of its key, so nobody at Tulio can open it. Only its owner can, and the people the owner lets look at it. Files you added for sale before we locked originals are private, and only people who bought them can download them. When you delete an artwork, its files are deleted too.
        </p>
        <h2 id="owning">Owning a digital original</h2>
        <p>Owning a digital original means that Tulio records you as its owner, and that only your key opens it here. You can keep it, use it for yourself and let others look at it. It does not give you the copyright, unless you and the artist agree so.</p>
        <p>Keep your keys safe. If all of them are lost, nobody can open the original again, and Tulio can’t replace it. Someone who had the file earlier may have kept a copy; using or selling that copy after the ownership changed breaks these rules.</p>
        <h2>What buyers get</h2>
        <p>Unless the artist states otherwise on the listing:</p>
        <Table
          head={['Purchase', 'The buyer gets', 'The buyer may not']}
          rows={[
            ['Original artwork', 'The physical piece', 'Reproduce, print or sell copies of it'],
            ['Print', 'The print, for personal display', 'Resell reproductions or use it commercially'],
            ['Digital original', 'The original file, as its only owner on Tulio, for personal use (wallpaper, printing for yourself)', 'Sell copies, publish it or use it commercially, unless the listing offers a commercial licence'],
            ['Commission', 'Personal use of the finished piece', 'Use it commercially unless agreed and paid for before work starts'],
          ]}
        />
        <p>The artist may show a commissioned piece in their portfolio unless the buyer and artist agreed to keep it private.</p>
      </>
    ),
  },
  protect,
  selling,
  commissions,
  refunds,
  ai: {
    title: 'AI-generated art',
    summary: 'AI-generated art must be labelled, and digital art is checked.',
    body: (
      <>
        <p>
          Buyers must know what they are looking at. Work made wholly or partly by generative AI (image generators and similar tools) may be posted only when the artist says so. It then
          carries an “AI-generated” label.
        </p>
        <ul>
          <li>Every upload starts with a question: did you make it by hand? For digital work we also ask whether it is AI-generated.</li>
          <li>Work that the artist says is not AI-generated may be checked before it goes public, and again when new pictures are added: by an AI tool that we run ourselves, and by our team. The AI tool never turns work down by itself; a person decides. AI-generated work is labelled and needs no check.</li>
          <li>The answers must be true. We remove work with a false answer, and we can close the account and take legal action.</li>
          <li>Ordinary digital tools (brushes, layers, colour and lighting adjustments) are not AI. Generating, filling in or replacing any part of an image with AI is.</li>
          <li>AI-generated work can’t be promoted.</li>
          <li>Commission artists may not use generative AI at any stage. If AI-made work is delivered, the buyer gets the full payment back and the artist's account is reviewed for closure.</li>
          <li>We may ask for process files (sketches, layers, work-in-progress photos) to check that a piece is not AI-generated.</li>
          <li>
            Reported work is reviewed within 48 hours. A first false answer means removal and a warning, and any sale payout for that work is held. Repeated or deliberate offences mean a
            permanent ban.
          </li>
          <li>Nobody may scrape Tulio art to train AI models, and Tulio does not do so either.</li>
        </ul>
      </>
    ),
  },
  community: {
    title: 'Community guidelines',
    summary: 'Be kind, be honest, and credit people.',
    body: (
      <>
        <p>Tulio is a place to share and sell art. Be kind, be honest, and credit people.</p>
        <ul>
          <li>
            <b>No harassment or hate:</b> no threats, bullying, or attacks on people for who they are.
          </li>
          <li>
            <b>No sexual content involving minors:</b> zero tolerance. We remove it, close the account and report it to the authorities.
          </li>
          <li>
            <b>Adult and graphic content:</b> allowed only when marked as mature, and hidden by default. Graphic violence must be marked as mature.
          </li>
          <li>
            <b>No impersonation:</b> do not pretend to be another artist, brand or person.
          </li>
          <li>
            <b>No fake engagement:</b> no bought followers, fake reviews, or coordinated likes.
          </li>
          <li>
            <b>Honest feedback:</b> critique the work, not the person.
          </li>
        </ul>
        <h2>How moderation works</h2>
        <p>Anyone can report a post, comment, listing or profile with the flag button. We review reports within 48 hours. Enforcement steps, in order:</p>
        <ol>
          <li>Warning</li>
          <li>Content removal</li>
          <li>Temporary suspension</li>
          <li>Permanent ban</li>
        </ol>
        <p>Severe breaches can skip steps. You can appeal any action within 14 days, and a different reviewer looks at it.</p>
      </>
    ),
  },
  copyright: {
    title: 'Copyright, stolen art and takedowns',
    summary: 'How to report work posted without permission.',
    body: (
      <>
        <p>Only post work you made or have the right to post. Art theft is the biggest trust risk on a platform like this, so we act quickly on reports.</p>
        <h2>Reporting</h2>
        <p>
          If your work is posted without permission, send a takedown notice to <a href="mailto:support@tulio.bd">support@tulio.bd</a>. It must include:
        </p>
        <ol>
          <li>A description of your work and where the original is (a link).</li>
          <li>The link to the post or listing you are reporting.</li>
          <li>Your name, address and email.</li>
          <li>A statement that you believe in good faith the use is not authorised.</li>
          <li>A statement, under penalty of perjury, that the notice is accurate and that you own or represent the rights.</li>
          <li>Your signature (typed is fine).</li>
        </ol>
        <h2>What we do</h2>
        <p>
          We remove or disable the post and any active listing, tell the poster, and pause payouts on it. The poster can send a counter-notice. If you do not file a court action within
          10 to 14 business days of the counter-notice, we may restore the content.
        </p>
        <p>
          <b>Repeat infringers.</b> Accounts with 3 confirmed infringements are permanently closed.
        </p>
      </>
    ),
  },
  privacy: {
    title: 'Privacy policy',
    summary: 'What we collect, why, and your rights.',
    body: (
      <>
        <p>
          We collect what we need to run the service and we do not sell personal data. Questions or requests: <a href="mailto:support@tulio.bd">support@tulio.bd</a>.
        </p>
        <Table
          head={['Data', 'Why we collect it', 'Who sees it']}
          rows={[
            ['Name, email, username (we take your name and verified email from Google if you sign in with it)', 'Create and secure your account', 'Email: only us. Username: public'],
            ['Profile (bio, avatar, location)', 'Show your public profile', 'Public'],
            ['Uploads, comments, likes', 'Run the social feed', 'Public, unless the post is a draft'],
            ['Messages and commission details', 'Let buyers and artists work together', 'The people in the conversation'],
            ['Activity status (active now, or when you were last active). Always on: it can’t be turned off', 'Let people know when you’re around to reply', 'Other signed-in members, in Messages'],
            ['Locked digital originals, fingerprints of their keys, and who owned them', 'Keep originals safe and show who owns them', 'Nobody can open the file but its owner and the people they let look. Owners’ names: the artist, the owners and our staff'],
            ['Shipping address, its place on the map, and order history', 'Deliver orders and handle returns', 'The seller and carrier for that order'],
            ['The address an artwork ships from', 'Arrange delivery', 'Only the artist and us. Everybody sees the area, such as “Mirpur, Dhaka North”'],
            ['Payment details', 'Take payment and pay out sellers', 'The payment provider handles them; we keep only a reference'],
            ['Device, IP address and usage data', 'Security, fixing bugs, improving the app', 'Us and our hosting providers'],
          ]}
        />
        <p>
          <b>Sharing.</b> We share data only with service providers acting for us (payment, hosting, email), when the law requires it, or in a sale of the business with notice to you. The address map comes from OpenStreetMap, which sees your IP address while the map is open. What you search on it, and where you put the pin, is looked up by our servers, without your name. If you use your current location, your browser or phone asks you first, and we keep only the pin you confirm.
        </p>
        <p>
          <b>Keeping data.</b> We keep account data while the account is open. If you close your account, we remove your profile and posts within 30 days, but keep order and payment
          records for 7 years for tax and fraud rules.
        </p>
        <p>
          <b>Your rights.</b> You can access, correct, export or delete your data, and object to some uses. Where GDPR, UK GDPR or California law applies, you also have the rights they
          give, and you can complain to your regulator. Email us at <a href="mailto:support@tulio.bd">support@tulio.bd</a> and we reply within 30 days.
        </p>
        <p>
          <b>Cookies.</b> We use one essential cookie to keep you signed in. We do not use analytics or marketing cookies.
        </p>
        <p>
          <b>Children.</b> Tulio is not for people under 13. We delete accounts we find belong to younger children.
        </p>
        <p>
          <b>Security.</b> Data is encrypted in transit, sign-in codes expire after 10 minutes, and staff passwords are hashed. If a breach affects you, we tell you and the regulator within 72 hours where required.
        </p>
      </>
    ),
  },
};
