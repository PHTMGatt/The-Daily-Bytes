import NewsComponent from '../components/NewsComponent';

const Trending = () => {
  return (
    <NewsComponent
      keywords="gaming"
      ranked
      heading="Latest in gaming"
      subtitle="Gaming and hardware news beyond the games on the home page."
    />
  );
};

export default Trending;
