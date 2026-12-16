import { ChangeDetectionStrategy, Component, OnInit } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { DecimalPipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { WINDOW_DAYS } from '../epgp/epgp.math';

interface Receipt {
  item_id: number;
  pivot?: { received_at?: string; is_offspec?: number };
}

interface RaiderStats {
  name: string;
  className: string;
  ep: number;
  raidCount: number;
  benchedCount: number;
  attendance: number;
  receivedAllTime: number;
  receivedInWindow: number;
  offspecCount: number;
}

/**
 * Attendance and loot-distribution statistics for the EPGP era.
 * Wishlist scoring does not exist here; priority lives on /epgp.
 */
@Component({
  selector: 'app-statistics-page',
  templateUrl: './statistics-page.component.html',
  styleUrls: ['./statistics-page.component.scss'],
  changeDetection: ChangeDetectionStrategy.Default,
  imports: [DecimalPipe, RouterLink],
})
export class StatisticsPageComponent implements OnInit {
  rows: RaiderStats[] = [];
  imported = '';
  loading = true;
  error = '';

  totalReceived = 0;
  totalReceivedInWindow = 0;
  averageAttendance = 0;

  constructor(private http: HttpClient) {}

  ngOnInit(): void {
    this.http
      .get<{ data: any[]; imported: string }>('assets/tmb-data.json', {
        headers: { 'Cache-Control': 'no-cache, no-store' },
      })
      .subscribe({
        next: ({ data, imported }) => {
          this.rows = this.buildRows(data || [], Date.now());
          this.imported = imported || '';
          this.totalReceived = this.rows.reduce(
            (n, r) => n + r.receivedAllTime,
            0
          );
          this.totalReceivedInWindow = this.rows.reduce(
            (n, r) => n + r.receivedInWindow,
            0
          );
          this.averageAttendance = this.rows.length
            ? this.rows.reduce((n, r) => n + r.attendance, 0) / this.rows.length
            : 0;
          this.rows.sort((a, b) => b.ep - a.ep || a.name.localeCompare(b.name));
          this.loading = false;
        },
        error: (err) => {
          this.error = `Could not load TMB snapshot: ${err?.message || err}`;
          this.loading = false;
        },
      });
  }

  private buildRows(raiders: any[], now: number): RaiderStats[] {
    const cutoff = now - WINDOW_DAYS * 24 * 60 * 60 * 1000;

    return raiders
      .filter((r) => r.is_alt === 0 && r.raid_group_id > 0)
      .map((raider) => {
        const receipts: Receipt[] = raider.received || [];
        const inWindow = receipts.filter((receipt) => {
          const at = receipt.pivot?.received_at;
          if (!at) return false;
          const ms = Date.parse(String(at).replace(' ', 'T'));
          return Number.isFinite(ms) && ms >= cutoff;
        });

        return {
          name: raider.name,
          className: raider.class,
          // Attendance is not a point system of its own: credits convert to EP.
          ep: Math.min(
            1000,
            Math.round(
              (raider.attendance_percentage || 0) * (raider.raid_count || 0) * 100
            )
          ),
          raidCount: raider.raid_count || 0,
          benchedCount: raider.benched_count || 0,
          attendance: raider.attendance_percentage || 0,
          receivedAllTime: receipts.length,
          receivedInWindow: inWindow.length,
          offspecCount: receipts.filter(
            (receipt) => receipt.pivot?.is_offspec === 1
          ).length,
        };
      });
  }
}
