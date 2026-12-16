import { NgModule } from '@angular/core';
import { Routes, RouterModule } from '@angular/router';
import { AdminPageComponent } from './admin-page/admin-page.component';
import { DashboardComponent } from './dashboard/dashboard.component';
import { ItemPageComponent } from './item-page/item-page.component';
import { RaiderPageComponent } from './raider-page/raider-page.component';
import { RosterPageComponent } from './roster-page/roster-page.component';
import { EpgpPageComponent } from './epgp/epgp-page.component';
import { GpPricesComponent } from './epgp/gp-prices.component';
import { StatisticsPageComponent } from './statistics/statistics-page.component';

const routes: Routes = [
  { path: '', redirectTo: '/home', pathMatch: 'full' },
  {
    path: 'home',
    component: DashboardComponent,
  },
  {
    path: 'roster',
    component: RosterPageComponent,
  },
  {
    path: 'item/:id',
    component: ItemPageComponent,
  },
  {
    path: 'raider/:name',
    component: RaiderPageComponent,
  },
  {
    path: 'zone',
    loadChildren: () => import('./zone/zone.module').then((m) => m.ZoneModule),
  },
  {
    path: 'epgp',
    component: EpgpPageComponent,
  },
  {
    path: 'gp-prices',
    component: GpPricesComponent,
  },
  {
    path: 'statistics',
    component: StatisticsPageComponent,
  },
  {
    path: 'admin',
    component: AdminPageComponent,
  },
];

@NgModule({
  imports: [RouterModule.forRoot(routes, { bindToComponentInputs: true })],
  exports: [RouterModule],
})
export class AppRoutingModule { }
