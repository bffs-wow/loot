import { ChangeDetectionStrategy, Component, OnInit } from '@angular/core';
import { EpgpDataService } from './epgp-data.service';

/**
 * Officer tooling for the EPGP pipeline: the /clm importgeneric standings
 * payload and the /clm importcsv item value overrides. Kept off /epgp so the
 * public page stays a standings page.
 */
@Component({
  selector: 'app-epgp-tools',
  templateUrl: './epgp-tools.component.html',
  styleUrls: ['./epgp-tools.component.scss'],
  changeDetection: ChangeDetectionStrategy.Default,
  imports: [],
})
export class EpgpToolsComponent implements OnInit {
  payload = '';
  overrideCsv = '';
  overrideRows: { id: number; name: string; price: number }[] = [];
  unpriced: { raider: string; itemId: number; slot: string }[] = [];
  imported = '';
  payloadState = 'Copy standings JSON';
  overrideState = 'Copy override CSV';
  loading = true;

  constructor(private epgpData: EpgpDataService) {}

  ngOnInit(): void {
    this.epgpData.load().subscribe({
      next: (data) => {
        this.payload = data.payload;
        this.overrideCsv = data.overrideCsv;
        this.overrideRows = data.overrideRows;
        this.unpriced = data.unpriced;
        this.imported = data.imported;
        this.loading = false;
      },
      error: () => (this.loading = false),
    });
  }

  copy(target: 'payload' | 'override'): void {
    const text = target === 'payload' ? this.payload : this.overrideCsv;
    navigator.clipboard?.writeText(text).then(
      () => (this[target === 'payload' ? 'payloadState' : 'overrideState'] = 'Copied'),
      () =>
        (this[target === 'payload' ? 'payloadState' : 'overrideState'] =
          'Copy failed')
    );
  }
}
