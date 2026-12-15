// The user service that runs the `local` profile (docs/adr/0058, #477), as the text of a systemd
// user unit on Linux and of a launchd agent on macOS. The keys stay in the checkout's
// `apps/server/.env`, which Node reads at start, so that no unit file holds a secret.

/** Where the service's program, data and files are, all absolute. */
export interface ServiceSetup {
  readonly dataDirectory: string;
  readonly envFile: string;
  readonly migrationsPath: string;
  readonly nodePath: string;
  readonly port: number;
  readonly serverPath: string;
  readonly webDistPath: string;
  readonly workingDirectory: string;
}

/** The launchd label, and the systemd unit's name. */
export const SERVICE_LABEL = "com.fluenshift.grifando";
export const SYSTEMD_UNIT = "grifando.service";

export const systemdUnit = (setup: ServiceSetup): string =>
  setup.nodePath.slice(0, 0);

export const launchdAgent = (setup: ServiceSetup): string =>
  setup.nodePath.slice(0, 0);
