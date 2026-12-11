import { PageDefinition } from "../models/data/Page";
import Modal from "../models/structure/Modal";
import ErrorHandler from "../utilities/ErrorHandler";
import { html } from "../utilities/HtmlTemplate";
import Util from "../utilities/Util";
import Component from "./Component";

interface ResourceType {
	urlPrefix: string;
}

const RESOURCE_TYPES: ResourceType[] = [
  { urlPrefix: "/comments/" },
  { urlPrefix: "/blips/" },
  { urlPrefix: "/forum_posts/" },
];

type CommentJson = {
  id: number,
  created_at: Date,
  updated_at: Date,
  post_id: number,
  creator_id: number,
  body: string,
  score: number,
  updater_id?: number | null,
  do_not_bump_post: boolean,
  is_hidden: boolean,
  is_sticky: boolean,
  warning_type?: string | null,
  warning_user_id?: number | null,
  creator_name: string,
  updater_name: string,
  vote: number,
};

const commentKeys = [
  "id",
  "created_at",
  "updated_at",
  "post_id",
  "creator_id",
  "body",
  "score",
  "updater_id",
  "do_not_bump_post",
  "is_hidden",
  "is_sticky",
  "warning_type",
  "warning_user_id",
  "creator_name",
  "updater_name",
  "vote",
];

export default class ReportContentData extends Component {
  /** The header line of the reported content ("Comment #1 on post #2 by user, 3 days ago"). */
  private static readonly headerSelector = "#c-tickets .ticket-display-content-header";

  public constructor() {
    super({
      constraint: PageDefinition.tickets.view,
      waitForDOM: RESOURCE_TYPES
        .map((r) => `${ReportContentData.headerSelector} a[href^="${r.urlPrefix}"]`)
        .join(", "),
    });
  }

  public Settings = {
    enabled: true,
    loadMessage: false,
  };

  protected async create(): Promise<void> {
    this.initSettingsMenu();
    const header = document.querySelector<HTMLElement>(ReportContentData.headerSelector);
    if (!header) return;

    let link: HTMLAnchorElement | null = null;
    for (const type of RESOURCE_TYPES) {
      link = header.querySelector<HTMLAnchorElement>(`a[href^="${type.urlPrefix}"]`);
      if (link) break;
    }
    if (!link) return;

    const info = html`<a class="reported-content-age-loading"><span>.</span><span>.</span><span>.</span></a>` as HTMLAnchorElement;
    const age = header.querySelector<HTMLElement>(".ticket-display-age");
    if (age) {
      age.insertAdjacentText("afterend", " ");
      age.nextSibling?.after(info);
    } else {
      header.append(" ", info);
    }

    // TODO: Replace w/ ZestyAPI when it gets generic resource fetching.
    const response = await fetch(new URL(link.href).pathname + ".json");
    const data = await response.json() as CommentJson;
    const created = new Date(data["created_at"]);

    info.classList.remove("reported-content-age-loading");
    Array.from(info.children).forEach(e => e.remove());
    info.innerText = "ⓘ";
    info.onclick = () => new Modal({
      autoOpen: true,
      title: "Comment Information",
    }).addContent(
      $(`<table>${commentKeys.map(e => `<tr><th scope="row"><b>${e}</b></th><td>${data[e]}</td></tr>`).join("\n")}</table>`)
    );
    // Kept off the `time` element; TimeKeeper swaps that element's title & text.
    info.title = `Info\nActionable from ${created} - ${Util.Time.advanceDate(created, {})}`;
  }

  private initSettingsMenu() {
    this.settingsMenuDialogParameters = {
      elements: [
        $(this.enabledElement),
        $(`<br />`),
        $(`<label for="setting-loadMessage" title="Should the reported content be loaded onto this page next time?">Load Message? <input type="checkbox" id="setting-loadMessage" name="setting-loadMessage" value="true" ${this.Settings.loadMessage ? "checked" : ""}></input></label><br />`),
      ],
      optionsOrTitle: "Reported Message",
      then: (e: FormData) => {
        if (!this.handleEnabledElement(e)) return;
        this.Settings.loadMessage = e.get("setting-loadMessage") === "true";
      },
    };
  }
}
