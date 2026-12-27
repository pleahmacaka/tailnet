import type { Http } from "@tailnet/core"
import type { TailnetSettings, TailnetSettingsPatch } from "../types"

/**
 * Tailnet-wide settings.
 *
 * Tailscale only. Headscale keeps what it has of these in its config file.
 */
export class TailscaleSettingsOps {
  constructor(
    private readonly http: Http,
    private readonly tailnet: string
  ) {}

  private get path(): string {
    return `/tailnet/${encodeURIComponent(this.tailnet)}/settings`
  }

  fetch(): Promise<TailnetSettings> {
    return this.http.json<TailnetSettings>(this.path)
  }

  /**
   * Changes the settings given and leaves the rest alone.
   *
   * @remarks
   * Risk: **write**. These apply to the whole tailnet. Turning approval off lets
   * every new device or user straight in, and a shorter key lifetime makes
   * machines log in again sooner.
   */
  update(patch: TailnetSettingsPatch): Promise<TailnetSettings> {
    return this.http.json<TailnetSettings>(this.path, {
      method: "PATCH",
      body: patch
    })
  }
}
