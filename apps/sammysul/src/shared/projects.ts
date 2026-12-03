// The projects the home page lists, and how the server sends them: newest release first.

export interface Project {
  /** Also its release tags' prefix: `<name>-v<version>`. */
  name: string;
  what: string;
  url: string;
}

export interface Listed extends Project {
  /** When its latest release came out (ISO); none for what isn't released, like lsel. */
  released?: string;
}

/** Newest release first; the unreleased keep their order, after the rest. */
export const byRelease = (listed: readonly Listed[]): Listed[] =>
  listed.toSorted((a, b) =>
    a.released === undefined || b.released === undefined
      ? Number(a.released === undefined) - Number(b.released === undefined)
      : Date.parse(b.released) - Date.parse(a.released),
  );

export const projects: readonly Project[] = [
  {
    name: "typ",
    what: "Compare fonts side by side on your own text, in your browser",
    url: "https://typ.sammysul.com",
  },
  {
    name: "yank-wars",
    what: "Vim golf: match the target in the fewest keystrokes",
    url: "https://yankwars.app",
  },
  {
    name: "zer0day",
    what: "An idle game about a hacker crew taking a city's networks, node by node",
    url: "https://zer0day.sammysul.com",
  },
  {
    name: "dajaj",
    what: "PUBG stats for the matches a group of friends played together",
    url: "https://dajaj.sammysul.com",
  },
  {
    name: "grab",
    what: "Preview and download a public Instagram profile's picture and newest posts",
    url: "https://grab.sammysul.com",
  },
  {
    name: "qwerty",
    what: "An endless feed of interesting things from open sources, no algorithm",
    url: "https://qwerty.sammysul.com",
  },
  {
    name: "lsel",
    what: "The source of all of them, and the kit they share",
    url: "https://git.sammysul.com/SammySul/lsel",
  },
];
