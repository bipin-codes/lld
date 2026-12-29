### Builder Pattern
Builder is a creational design pattern that lets you construct complex objects step by step. The pattern allows you to produce different types and representations of an object using the same construction code.

#### Problem
Imagine a complex object that requires laborious, step-by-step initialization of many fields and nested objects. Such initialization code is usually buried inside a monstrous constructor with lots of parameters. 

![alt text](image.png)

For example, let’s think about how to create a House object. To build a simple house, you need to construct four walls and a floor, install a door, fit a pair of windows, and build a roof. But what if you want a bigger, brighter house, with a backyard and other goodies (like a heating system, plumbing, and electrical wiring)?

- The simplest solution is to extend the base House class and create a set of subclasses to cover all combinations of the parameters. Any new parameter, such as the porch style, will require growing this hierarchy even more.

- You can create a giant constructor right in the base House class with all possible parameters that control the house object. While this approach indeed eliminates the need for subclasses, it creates another problem.

#### Solution
The Builder pattern suggests that you extract the object construction code out of its own class and move it to separate objects called builders.

The pattern organizes object construction into a set of steps (buildWalls, buildDoor, etc.). To create an object, you execute a series of these steps on a builder object. The important part is that you don’t need to call all of the steps. You can call only those steps that are necessary for producing a particular configuration of an object.

Some of the construction steps might require different implementation when you need to build various representations of the product. For example, walls of a cabin may be built of wood, but the castle walls must be built with stone.

Here, you can create several different builder classes that implement the same set of building steps, but in a different manner. Then you can use these builders in the construction process to produce different kinds of objects.

`Imagine a builder that builds everything from wood and glass, a second one that builds everything with stone and iron and a third one that uses gold and diamonds. By calling the same set of steps, you get a regular house from the first builder, a small castle from the second and a palace from the third. `

However, this would only work if the client code that calls the building steps is able to interact with builders using a common interface.

```
interface Builder{
    producePartA(): void;
    producePartB(): void;
    producePartC(): void;
}
```
```
class ConcreteBuilder1 implements Builder{
    private product: Product1;
    
    constructor(){
        this.reset();
    }

    public reset(): void{
        this.product = new Product1();
    }

    public producePartA(): void{
        this.product.parts.push('A1');
    }
    public producePartB(): void{
        this.product.parts.push('B1');
    }
    public producePartC(): void{
        this.product.parts.push('C1');
    }

    public getProduct(): Product1 {
        const result = this.product;
        this.reset(); //resetting the created product...
        return result;
    }
}
```

```
class Product1 {
    public parts: string[] = [];

    public listParts(): void {
        console.log(`Product parts: ${this.parts.join(', ')}\n`);
    }
}
```

```
class Director{
    class builder: Builder;

    public setBuilder(builder: Builder): void{
        this.builder = builder;
    }

    public buildMVP(): void{
        this.builder.productPartA();
    }
    public buildFullyFeatured(): void{
        this.builder.productPartA();
        this.builder.productPartB();
        this.builder.productPartC();
    }
} 
```

```
//CLIENT CODE
function clientCode(director: Director) {
    const builder = new ConcreteBuilder1();
    director.setBuilder(builder);

    console.log('Standard basic product:');
    director.buildMinimalViableProduct();
    builder.getProduct().listParts();

    console.log('Standard full featured product:');
    director.buildFullFeaturedProduct();
    builder.getProduct().listParts();

    // Remember, the Builder pattern can be used without a Director class.
    console.log('Custom product:');
    builder.producePartA();
    builder.producePartC();
    builder.getProduct().listParts();
}

const director = new Director();
clientCode(director);
```