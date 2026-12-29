import { useEffect, useState } from "react";
import { PiRocketLaunchFill } from "react-icons/pi";

const REPO = "Amadeus105/Web-diary";

const timeAgo = (iso) => {
  const minutes = Math.floor((Date.now() - new Date(iso)) / 60000);
  if (minutes < 60) return `${Math.max(1, minutes)} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return days === 1 ? "yesterday" : `${days} days ago`;
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
};

const WhatsNew = () => {
  const [commits, setCommits] = useState(null);

  useEffect(() => {
    fetch(`https://api.github.com/repos/${REPO}/commits?per_page=5`)
      .then((r) => r.json())
      .then((data) => setCommits(Array.isArray(data) ? data : []))
      .catch(() => setCommits([]));
  }, []);

  return (
    <section className="home-panel" style={{ "--c": "#d08f1c" }}>
      <h2><PiRocketLaunchFill /> What's new on the site</h2>
      {commits === null && <p className="home-quiet">Loading updates</p>}
      {commits?.length === 0 && <p className="home-quiet">Updates didn't load. GitHub may be busy, look again later.</p>}
      {commits?.length > 0 && (
        <ul className="news">
          {commits.map((c) => (
            <li key={c.sha}>
              <a href={c.html_url} target="_blank" rel="noreferrer">{c.commit.message.split("\n")[0]}</a>
              <time dateTime={c.commit.author.date}>{timeAgo(c.commit.author.date)}</time>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
};

export default WhatsNew;
