/** `GET /about.json`, in the format required by the subject. */

export interface AboutNode {
  name: string;
  description: string;
}

export interface AboutServiceEntry {
  name: string;
  actions: AboutNode[];
  reactions: AboutNode[];
}

export interface About {
  client: {
    /** IP address of the client that made the request. */
    host: string;
  };
  server: {
    /** Server time, in seconds since the Unix epoch. */
    current_time: number;
    services: AboutServiceEntry[];
  };
}
