import { TestBed } from '@angular/core/testing';
import { SwUpdate, UnrecoverableStateEvent, VersionEvent } from '@angular/service-worker';
import { provideTranslateService, TranslateService } from '@ngx-translate/core';
import { Subject } from 'rxjs';
import english from '../../../public/i18n/en-US.json';
import { RELOAD, UpdateBar } from './update-bar';

async function openBar() {
  const versionUpdates = new Subject<VersionEvent>();
  const unrecoverable = new Subject<UnrecoverableStateEvent>();
  const reload = vi.fn();
  TestBed.configureTestingModule({
    providers: [
      provideTranslateService(),
      { provide: SwUpdate, useValue: { isEnabled: true, versionUpdates, unrecoverable, checkForUpdate: async () => false } },
      { provide: RELOAD, useValue: reload },
    ],
  });
  const translate = TestBed.inject(TranslateService);
  translate.setTranslation('en-US', english);
  translate.use('en-US');
  const fixture = TestBed.createComponent(UpdateBar);
  await fixture.whenStable();
  const page: HTMLElement = fixture.nativeElement;
  return { versionUpdates, unrecoverable, reload, page, settle: () => fixture.whenStable() };
}

describe('the new version bar', () => {
  it('stays hidden while a new version is only being downloaded', async () => {
    const { versionUpdates, page, settle } = await openBar();
    versionUpdates.next({ type: 'VERSION_DETECTED', version: { hash: 'b' } });
    await settle();
    expect(page.textContent).not.toContain('New version ready');
  });

  it('appears once the new version is ready, and reloads only when asked', async () => {
    const { versionUpdates, reload, page, settle } = await openBar();
    versionUpdates.next({ type: 'VERSION_READY', currentVersion: { hash: 'a' }, latestVersion: { hash: 'b' } });
    await settle();
    expect(page.textContent).toContain('New version ready');
    expect(reload).not.toHaveBeenCalled();
    page.querySelector('button')!.click();
    expect(reload).toHaveBeenCalledOnce();
  });

  it('also appears when the installed copy is broken and only a reload fixes it', async () => {
    const { unrecoverable, page, settle } = await openBar();
    unrecoverable.next({ type: 'UNRECOVERABLE_STATE', reason: 'a file is gone' });
    await settle();
    expect(page.textContent).toContain('New version ready');
  });
});
