import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { LootFeedComponent } from './loot-feed/loot-feed.component';
import { WowheadTooltipDirective } from './wowhead-tooltips/wowhead-tooltip.directive';
import { ZonePipe } from './zone-pipe/zone.pipe';
import { RouterModule } from '@angular/router';
import { NgSelectModule } from '@ng-select/ng-select';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { FontAwesomeModule } from '@fortawesome/angular-fontawesome';
import { FormatOrderPipe } from './format-order-pipe/format-order.pipe';

@NgModule({
  declarations: [
    LootFeedComponent,
    WowheadTooltipDirective,
    ZonePipe,
    FormatOrderPipe,
  ],
  imports: [
    CommonModule,
    RouterModule,
    FormsModule,
    ReactiveFormsModule,
    FontAwesomeModule,
    NgSelectModule,
  ],
  exports: [
    LootFeedComponent,
    WowheadTooltipDirective,
    ZonePipe,
    FormatOrderPipe,
  ],
})
export class SharedComponentsModule {}
