import { Component, computed, inject, signal } from '@angular/core';
import { MAT_BOTTOM_SHEET_DATA, MatBottomSheetRef } from '@angular/material/bottom-sheet';
import { MatButton } from '@angular/material/button';
import { MatButtonToggle } from '@angular/material/button-toggle';
import { MatListModule, type MatSelectionListChange } from '@angular/material/list';
import { TranslatePipe } from '@ngx-translate/core';
import type { NomineeNames } from '../nominees/nominee-names';
import { Poster } from '../posters/poster';

export interface WinnerSheetData {
  name: string;
  nominees: (NomineeNames & { id: string })[];
  /** The ones it has now. */
  winners: string[];
}

/** The Nominees of one Category. It closes by itself with the Winners, or with nothing. */
@Component({
  selector: 'app-winner-sheet',
  imports: [MatButton, MatButtonToggle, MatListModule, Poster, TranslatePipe],
  templateUrl: './winner-sheet.html',
  styleUrl: './winner-sheet.scss',
})
export class WinnerSheet {
  private readonly sheet = inject<MatBottomSheetRef<WinnerSheet, string[]>>(MatBottomSheetRef);
  protected readonly data = inject<WinnerSheetData>(MAT_BOTTOM_SHEET_DATA);

  protected readonly tie = signal(this.data.winners.length > 1);
  protected readonly chosen = signal(this.data.winners);
  protected readonly hint = computed(() => {
    if (this.tie()) return ['winners.tieBoth', 'winners.tieOther', 'winners.tieChange'][this.chosen().length];
    return this.data.winners.length ? 'winners.change' : null;
  });

  /** The list only says this for a tap, unlike its options, which also say it when they open already selected. */
  protected choose({ options: [option] }: MatSelectionListChange): void {
    const nominee: string = option.value;
    const others = this.tie() ? this.chosen().filter((one) => one !== nominee) : [];
    this.chosen.set(option.selected ? [...others, nominee] : others);
    if (this.chosen().length === (this.tie() ? 2 : 1)) this.close(this.chosen());
  }

  protected close(winners?: string[]): void {
    this.sheet.dismiss(winners);
  }
}
