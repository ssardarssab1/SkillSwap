import './Product.css';

const Product = () => {
  return (
    <div className="product">
      <h2>Product</h2>
      <p>
        Discover our Skill Swap product features and benefits. 
        Learn more about how Skill Swap can help you connect, learn, and grow!
      </p>
      <div className="product-image">
        {/* Add your product image or illustration here */}
      </div>
      <button className="learn-more-btn">Learn More</button>
    </div>
  );
};

export default Product;

