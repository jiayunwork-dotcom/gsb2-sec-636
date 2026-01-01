import { Component, signal } from '@angular/core';

@Component({
  selector: 'app-root',
  template: `
    <h1>陶坊配料台</h1>
    <label>总重（克）<input #weight type="number" value="500"></label>
    <label>件数<input #count type="number" value="10"></label>
    <button (click)="show('clay', weight.valueAsNumber, count.valueAsNumber)">泥料</button>
    <button (click)="show('glaze', weight.valueAsNumber, count.valueAsNumber)">釉料</button>
    <output>{{ result() }}</output>
  `,
})
export class App {
  result = signal('请选择材料');

  async show(material: string, grams: number, pieces: number) {
    const recipe = await import('./recipe');
    try {
      this.result.set(`每件 ${recipe.mix(material, grams, pieces)} 克`);
    } catch (error) {
      this.result.set(String(error));
    }
  }
}
