import { override } from '@microsoft/decorators';
import {
  BaseApplicationCustomizer,
  PlaceholderContent,
  PlaceholderName
} from '@microsoft/sp-application-base';
import * as react19App from 'react19-app';

type Region = 'header' | 'footer';

/**
 * Connects SharePoint to the React 19 app and contains no UI of its own.
 * This project is limited to what SPFx 1.5.1 can compile, so features belong in ../react-app.
 */
export default class ShellApplicationCustomizer extends BaseApplicationCustomizer<{}> {
  private _app: react19App.IShellHandle | undefined;
  private _placeholders: { [region: string]: PlaceholderContent | undefined } = {};

  @override
  public onInit(): Promise<void> {
    const { pageContext, placeholderProvider } = this.context;

    this._app = react19App.start({
      properties: this.properties,
      site: {
        webUrl: pageContext.web.absoluteUrl,
        siteUrl: pageContext.site.absoluteUrl,
        webTitle: pageContext.web.title,
        userName: pageContext.user.displayName
      },
      getPlaceholder: (region: Region) => this._getPlaceholder(region)
    });

    placeholderProvider.changedEvent.add(this, this._refresh);
    return Promise.resolve();
  }

  @override
  protected onDispose(): void {
    this.context.placeholderProvider.changedEvent.remove(this, this._refresh);
    if (this._app) {
      this._app.stop();
      this._app = undefined;
    }
    // Do not dispose the placeholders here: SharePoint does it right after this call, and in
    // SPFx 1.5.1 doing it twice throws and stops the next site's extensions from loading.
    super.onDispose();
  }

  private _refresh(): void {
    if (this._app) {
      this._app.refresh();
    }
  }

  /** Placeholders are created only when a region has content, because an empty one takes up space. */
  private _getPlaceholder(region: Region): HTMLElement | undefined {
    if (!this._placeholders[region]) {
      this._placeholders[region] = this.context.placeholderProvider.tryCreateContent(
        region === 'header' ? PlaceholderName.Top : PlaceholderName.Bottom,
        { onDispose: () => { this._placeholders[region] = undefined; } }
      );
    }
    const content: PlaceholderContent | undefined = this._placeholders[region];
    return content && content.domElement;
  }
}
