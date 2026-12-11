import { PageDefinition } from "../models/data/Page";
import User from "../models/data/User";
import { TemplateBuilder, TemplateData } from "../models/structure/TemplateBuilder";
import { html } from "../utilities/HtmlTemplate";
import Component from "./Component";

// #region Type Stuff
interface AtypicalButton extends TemplateData {
	/** Legacy field kept for backward compatibility with stored data. */
	text: string;
}

interface NamedButton extends TemplateData {
	/** Legacy field kept for backward compatibility with stored data. */
	name: string;
}

interface StoredButton extends AtypicalButton, NamedButton {}

type Settings = {
  enabled: boolean;
  buttons: (AtypicalButton | NamedButton | StoredButton | TemplateData)[];
  insertMode: "replace" | "insert";
  greeting: string;
};
// #endregion Type Stuff

const DEFAULT_GREETING = "Hi %reporterName%,\n\n";

const FLAG_TEXT = "Thank you for the report. However, when a post is not suited for our site, a [i]\"flag\":[/help/flag_for_deletion][/i] is the correct remedy. [i]Reports[/i] are for when the [i]conduct[/i] relating to the post is disallowed (e.g. tag warring, removal of valid sources, uploaded with not enough tags, etc.), not for when the post's [i]content[/i] itself is disallowed.\n\n";
const FLAG_TEXT_END = ", but for future reference, you can flag posts by selecting `Flag` instead of `Report` in the sidebar. If you have trouble remembering, selecting the appropriate reason on either page will redirect you to the correct mechanism if the current one is incorrect.";

export default class TicketReasons extends Component {

  private builder?: TemplateBuilder;
  /** The name of the user who filed the ticket. Used for `%reporterName%` substitution. */
  private reporterName = "";
  private isEnabled: boolean;

  public constructor() {
    super({
      constraint: PageDefinition.tickets.view,
      waitForDOM: "textarea[name='ticket[response]']",
      dependencies: ["TicketData"],
    });
    this.isEnabled = User.isModerator || User.isAdmin;
  }

  public static get defaultTemplates(): TemplateData[] {
    return [
      { title: "Handled", body: "This ticket has been handled, thank you!" },
      { title: "Reviewed", body: "This ticket has been reviewed, thank you!" },
      { title: "NAT", body: "Thank you for the heads-up! We've reviewed the ticket and completed our investigation into the matter; however, we've decided it does not warrant action at this time." },
      { title: "Reply", body: "Looks like you accidentally pressed report instead of reply. No worries, it happens!" },
      { title: "Already (Rec)", body: "Thank you for your report, but this user has already received a record for this matter." },
      { title: "Already (Ban)", body: "Thank you for your report, but this user is already banned." },
      { title: "Blacklist", body: 'Thank you for your report, but this post\'s content does not violate our "uploading guidelines":[/help/uploading_guidelines].\nIf you find the contents of the post objectionable, we\'d ask you to add the relevant tags (or the post\'s id itself) to your "blacklist":[/help/blacklist].' },
      { title: "Takedown", body: 'Thank you for your report, but this matter needs to be handled via a takedown request.\nDirectors may request a takedown "here":/static/takedown.\nWe do not accept third party takedowns.' },
      { title: "DMed", body: "Thank you for your report, we've discussed the matter with them."},
    ];
  }

  public Settings: Settings = {
    enabled: true,
    buttons: TicketReasons.defaultTemplates,
    insertMode: "replace",
    greeting: DEFAULT_GREETING,
  };

  private readonly settingsButtonLabel = "Ticket Template Settings";
  protected create(): Promise<void> {
    if (!this.isEnabled) return Promise.resolve();
    this.initSettingsMenu();

    const target = document.querySelector<HTMLTextAreaElement>("textarea[name='ticket[response]']");
    if (!target) return Promise.resolve();

    // Lift the reporter name for `%reporterName%` substitution: the first "<user> reported <time>" block.
    // Scoped to the first block so a ticket w/o a creator link doesn't pick up the responder's name.
    const creator = document.querySelector<HTMLElement>("#c-tickets .ticket-display-report-creator");
    this.reporterName = creator?.querySelector<HTMLElement>("a[href^='/users/']")?.innerText.trim() ?? "";

    const scopedInsertMode = () => this.Settings.insertMode;
    this.builder = new TemplateBuilder({
      targetField: target,
      label: "Ticket reply templates",
      get insertMode() { return scopedInsertMode(); },
      defaults: TicketReasons.defaultTemplates,
      getTemplates: () => this.Settings.buttons.map((b) => ({
        title: b.title ?? b.name ?? "",
        body: b.body ?? b.text ?? "",
      } as TemplateData)),
      setTemplates: (next) => { this.Settings.buttons = next; },
      transform: (template) => {
        const greeting = this.Settings.greeting;
        const text = greeting.includes("%body%")
          ? greeting.replace("%body%", template.body)
          : `${greeting}${template.body}`;
        return text.replace(/%reporterName%/g, this.reporterName);
      },
      pinnedChip: {
        title: "Greeting",
        getBody: () => this.Settings.greeting,
        setBody: (body) => { this.Settings.greeting = body; },
        defaultBody: DEFAULT_GREETING,
      },
    });
    this.builder.mount();
    return Promise.resolve();
  }

  protected async destroy(): Promise<void> {
    this.builder?.destroy();
  }

  private initSettingsMenu() {
    this.settingsMenuDialogParameters = {
      elements: [
        $(this.enabledElement),
        $(`<br />`),
        $(html`<fieldset title="How should the button's text be added to the text box?">
            <legend>Text insertion mode</legend>
            <label for="setting-insertMode-insert" title="Insert the text at the cursor position.">Insert <input type="radio" id="setting-insertMode-insert" name="setting-insertMode" value="insert"${(this.Settings.insertMode ?? "insert") === "insert" ? " checked" : ""} /></label>
            <label for="setting-insertMode-replace" title="Replace the entire contents of the text box.">Replace <input type="radio" id="setting-insertMode-replace" name="setting-insertMode" value="replace"${this.Settings.insertMode === "replace" ? " checked" : ""} /></label>
          </fieldset>` as HTMLFieldSetElement),
        $(`<br />`),
      ],
      optionsOrTitle: this.settingsButtonLabel,
      then: (e: FormData) => {
        if (!this.handleEnabledElement(e)) return;
        const v = e.get("setting-insertMode");
        if (v && (v === "insert" || v === "replace")) this.Settings.insertMode = v;
      },
    };
  }
}
